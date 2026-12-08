package com.young.inablink.record;

import java.time.Duration;
import java.util.List;
import java.util.Random;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.Test;

import com.young.inablink.game.domain.Flash;
import com.young.inablink.game.domain.FlashStep;
import com.young.inablink.game.service.FlashSequenceGenerator;
import com.young.inablink.story.StageDefinition;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RecordRunTests {

    @Test
    void sevenSecondsStartsWhenInputOpensAndTimeoutSavesOnlyClearedRounds() {
        Harness test = new Harness();
        RecordRun.Snapshot first = test.run.start();
        test.waitMs(10_000);
        assertThrows(RecordRun.InvalidTurn.class, () -> test.run.move(turn(first), first.steps().getFirst().cells()));
        RecordRun.Snapshot open = test.run.ready(turn(first));
        assertEquals(7_000, open.remainingMs());

        RecordRun.Snapshot second = test.clearRound(first);
        assertEquals(2, second.round());
        assertEquals(120, second.score());
        test.run.ready(turn(second));
        test.waitMs(6_999);
        assertNull(test.run.timeout(turn(second)).finishReason());
        test.waitMs(1);
        RecordRun.Snapshot finish = test.run.move(turn(second), second.steps().getFirst().cells());
        assertEquals(RecordRun.FinishReason.TIMEOUT, finish.finishReason());
        assertEquals(120, finish.personalBest());
        assertEquals(1, finish.clearedRounds());
        assertEquals(finish, test.run.timeout(turn(second)));
        assertEquals(1, test.saves.get());
    }

    @Test
    void redAndOrangeShareTheirInputTimeWhileTheTransitionIsPaused() {
        Harness test = new Harness();
        RecordRun.Snapshot next = test.run.start();
        while (next.round() < 5) next = test.clearRound(next);
        List<FlashStep> red = next.steps().stream().filter(step -> step.color() == Flash.Color.RED).toList();
        test.run.ready(turn(next));
        test.waitMs(3_000);
        for (FlashStep step : red) next = test.run.move(turn(next), step.cells());
        assertEquals(RecordRun.Phase.ORANGE_INPUT, next.phase());
        assertEquals(4_000, next.remainingMs());
        assertFalse(next.acceptingInput());

        test.waitMs(600);
        assertEquals(4_000, test.run.ready(turn(next)).remainingMs());
        test.waitMs(4_000);
        RecordRun.Snapshot timedOut = test.run.timeout(turn(next));
        assertEquals(RecordRun.FinishReason.TIMEOUT, timedOut.finishReason());
        assertEquals(4, timedOut.clearedRounds());
    }

    @Test
    void incorrectInputClosesTheRunButQuittingAnActiveRunDoesNotSave() {
        Harness test = new Harness();
        RecordRun.Snapshot round = test.clearRound(test.run.start());
        test.run.ready(turn(round));
        int correctCell = round.steps().getFirst().cells().getFirst();
        RecordRun.Snapshot wrong = test.run.move(turn(round), List.of(correctCell % 9 + 1));
        assertEquals(RecordRun.FinishReason.WRONG_INPUT, wrong.finishReason());
        assertEquals(120, wrong.personalBest());
        assertEquals(1, test.saves.get());

        Harness abandoned = new Harness();
        abandoned.clearRound(abandoned.run.start());
        RecordRun.Snapshot quit = abandoned.run.quit();
        assertEquals(RecordRun.FinishReason.QUIT, quit.finishReason());
        assertEquals(0, abandoned.saves.get());
    }

    @Test
    void rulesAddGimmicksAtFixedRoundsAndKeepIncreasingLength() {
        assertEquals(StageDefinition.Rule.CLASSIC, RecordRules.round(4).rule());
        assertEquals(StageDefinition.Rule.COLOR_SPLIT, RecordRules.round(5).rule());
        assertEquals(StageDefinition.Rule.SIMULTANEOUS, RecordRules.round(9).rule());
        assertEquals(1, RecordRules.round(10).simultaneousSteps());
        assertEquals(2, RecordRules.round(11).simultaneousSteps());
        assertEquals(StageDefinition.Rule.COLOR_SPLIT_SIMULTANEOUS, RecordRules.round(13).rule());
        assertTrue(RecordRules.round(40).flashCount() > RecordRules.round(13).flashCount());
    }

    @Test
    void scoreRoundsOnceAfterMultiplyingGimmicksAndSpeed() {
        List<FlashStep> colors = List.of(
                step(1, Flash.Color.RED), step(2, Flash.Color.ORANGE),
                step(3, Flash.Color.RED), step(4, Flash.Color.ORANGE));
        assertEquals(389, RecordRules.score(5, colors, true, Duration.ofMillis(1_600).toNanos()).points());
        List<FlashStep> combined = List.of(
                new FlashStep(List.of(1, 2), Flash.Color.RED),
                new FlashStep(List.of(3, 4), Flash.Color.ORANGE));
        RecordRules.RoundScore score = RecordRules.score(13, combined, true, Duration.ofMillis(3_200).toNanos());
        assertEquals(3, score.gimmicks());
        assertEquals(5.832, score.gimmickMultiplier(), 0.000001);
        assertEquals(1.10, score.speedMultiplier(), 0.000001);
        assertEquals(2_181, score.points());
    }

    private static FlashStep step(int cell, Flash.Color color) {
        return new FlashStep(List.of(cell), color);
    }

    private static RecordRun.Turn turn(RecordRun.Snapshot state) {
        return new RecordRun.Turn(state.round(), state.phase());
    }

    private static class Harness {
        private final AtomicLong clock = new AtomicLong();
        private final AtomicInteger saves = new AtomicInteger();
        private final RecordRun run = new RecordRun(UUID.randomUUID(), 5L,
                stage -> new FlashSequenceGenerator().generate(stage, new Random(33)),
                clock::get, (score, rounds) -> {
                    saves.incrementAndGet();
                    return score;
                });

        private void waitMs(long milliseconds) {
            clock.addAndGet(Duration.ofMillis(milliseconds).toNanos());
        }

        private RecordRun.Snapshot clearRound(RecordRun.Snapshot start) {
            List<FlashStep> steps = start.steps();
            RecordRun.Snapshot current = run.ready(turn(start));
            if (start.rule().splitsColors()) {
                for (FlashStep step : steps.stream().filter(flash -> flash.color() == Flash.Color.RED).toList()) {
                    waitMs(1);
                    current = run.move(turn(current), step.cells());
                }
                current = run.ready(turn(current));
                steps = steps.stream().filter(flash -> flash.color() == Flash.Color.ORANGE).toList();
            }
            for (FlashStep step : steps) {
                waitMs(1);
                current = run.move(turn(current), step.cells());
            }
            return current;
        }
    }
}
