package com.young.inablink.game.domain;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.Test;

import com.young.inablink.story.StageDefinition;

import static com.young.inablink.game.domain.Flash.Color.ORANGE;
import static com.young.inablink.game.domain.Flash.Color.RED;
import static com.young.inablink.game.domain.Game.Phase.CLASSIC_INPUT;
import static com.young.inablink.game.domain.Game.Phase.CLEARED;
import static com.young.inablink.game.domain.Game.Phase.FAILED;
import static com.young.inablink.game.domain.Game.Phase.ORANGE_INPUT;
import static com.young.inablink.game.domain.Game.Phase.RED_INPUT;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class GameTests {

    @Test
    void classicCountsTheSameCellTwiceWhenItFlashesTwice() {
        StageDefinition stage = new StageDefinition("1-1", StageDefinition.Rule.CLASSIC, 2, false, "1-2");
        Game game = new Game(UUID.randomUUID(), stage, null, List.of(new Flash(2, ORANGE), new Flash(2, ORANGE)));

        assertEquals(new Game.Progress(CLASSIC_INPUT, 1, 2, 1, 0, 3), press(game, 2).progress());
        List<Flash> nextSequence = List.of(new Flash(3, ORANGE), new Flash(4, ORANGE));
        Game.PressResult result = game.press(2, () -> nextSequence, () -> { });
        assertEquals(new Game.Progress(CLASSIC_INPUT, 0, 2, 2, 1, 3), result.progress());
        assertEquals(nextSequence, result.nextSequence());
    }

    @Test
    void colorSplitPreservesOrderWithinEachColorAndResetsProgressForOrange() {
        StageDefinition stage = new StageDefinition("2-1", StageDefinition.Rule.COLOR_SPLIT, 4, false, "2-2");
        Game game = new Game(UUID.randomUUID(), stage, null, List.of(
                new Flash(2, ORANGE), new Flash(5, RED), new Flash(4, ORANGE), new Flash(1, RED)
        ));

        assertEquals(new Game.Progress(RED_INPUT, 0, 2, 1, 0, 3), game.progress());
        assertEquals(new Game.Progress(RED_INPUT, 1, 2, 1, 0, 3), press(game, 5).progress());
        assertEquals(new Game.Progress(ORANGE_INPUT, 0, 2, 1, 0, 3), press(game, 1).progress());
        assertEquals(new Game.Progress(ORANGE_INPUT, 1, 2, 1, 0, 3), press(game, 2).progress());
        assertEquals(new Game.Progress(RED_INPUT, 0, 2, 2, 1, 3), press(game, 4).progress());
    }

    @Test
    void wrongColorSequenceEndsTheGameEvenIfTheCellAppearedInThePattern() {
        StageDefinition stage = new StageDefinition("2-1", StageDefinition.Rule.COLOR_SPLIT, 4, false, "2-2");
        Game game = new Game(UUID.randomUUID(), stage, null, List.of(
                new Flash(2, ORANGE), new Flash(5, RED), new Flash(4, ORANGE), new Flash(1, RED)
        ));

        assertEquals(new Game.Progress(FAILED, 0, 2, 1, 0, 3), press(game, 2).progress());
        assertThrows(Game.FinishedException.class, () -> press(game, 5));
    }

    @Test
    void regularStageSavesOnlyAfterThreeSuccessfulPlays() {
        assertClearOnRequiredPlay(false, 3);
    }

    @Test
    void bossStageSavesOnlyAfterFiveSuccessfulPlays() {
        assertClearOnRequiredPlay(true, 5);
    }

    @Test
    void finalInputCanBeRetriedAfterAFailedSave() {
        StageDefinition stage = new StageDefinition("1-1", StageDefinition.Rule.CLASSIC, 1, false, "1-2");
        Game game = new Game(UUID.randomUUID(), stage, 21L, List.of(new Flash(2, ORANGE)));
        press(game, 2);
        press(game, 2);

        assertThrows(IllegalStateException.class, () -> game.press(2, game::sequence, () -> {
            throw new IllegalStateException("Simulated write failure");
        }));
        assertEquals(new Game.Progress(CLASSIC_INPUT, 0, 1, 3, 2, 3), game.progress());
        assertEquals(CLEARED, press(game, 2).progress().phase());
    }

    private void assertClearOnRequiredPlay(boolean boss, int requiredPlays) {
        StageDefinition stage = new StageDefinition("test", StageDefinition.Rule.CLASSIC, 1, boss, null);
        Game game = new Game(UUID.randomUUID(), stage, 21L, List.of(new Flash(2, ORANGE)));
        AtomicInteger saves = new AtomicInteger();

        for (int play = 1; play < requiredPlays; play++) {
            Game.PressResult result = game.press(2, game::sequence, saves::incrementAndGet);
            assertEquals(new Game.Progress(CLASSIC_INPUT, 0, 1, play + 1, play, requiredPlays), result.progress());
            assertEquals(0, saves.get());
        }

        Game.PressResult last = game.press(2, game::sequence, saves::incrementAndGet);
        assertEquals(new Game.Progress(CLEARED, 1, 1, requiredPlays, requiredPlays, requiredPlays), last.progress());
        assertEquals(1, saves.get());
        assertThrows(Game.FinishedException.class, () -> press(game, 2));
    }

    private Game.PressResult press(Game game, int cell) {
        return game.press(cell, game::sequence, () -> { });
    }
}
