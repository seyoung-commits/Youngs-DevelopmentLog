package com.young.inablink.record;

import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.LongSupplier;

import com.young.inablink.game.domain.Flash;
import com.young.inablink.game.domain.FlashStep;
import com.young.inablink.story.StageDefinition;

public final class RecordRun {

    static final long INPUT_WINDOW_NANOS = Duration.ofSeconds(7).toNanos();

    private final UUID id;
    private final Long userId;
    private final Function<StageDefinition, List<FlashStep>> generateSteps;
    private final LongSupplier clock;
    private final BiFunction<Long, Integer, Long> saveBest;

    private int round = 1;
    private long score;
    private StageDefinition definition;
    private List<FlashStep> steps;
    private List<FlashStep> expected;
    private Phase phase;
    private int inputCount;
    private long remainingNanos;
    private long startedAt;
    private boolean acceptingInput;
    private FinishReason finishReason;
    private Long personalBest;
    private RecordRules.RoundScore lastRoundScore;

    RecordRun(UUID id, Long userId, Function<StageDefinition, List<FlashStep>> generateSteps,
              LongSupplier clock, BiFunction<Long, Integer, Long> saveBest) {
        this.id = id;
        this.userId = userId;
        this.generateSteps = generateSteps;
        this.clock = clock;
        this.saveBest = saveBest;
        beginRound(1);
    }

    public Long userId() {
        return userId;
    }

    public synchronized Snapshot start() {
        return snapshot(clock.getAsLong(), true);
    }

    public synchronized Snapshot ready(Turn turn) {
        long now = clock.getAsLong();
        if (finishReason == null) {
            requireCurrentTurn(turn);
            if (acceptingInput) {
                expireIfNeeded(now);
            } else {
                startedAt = now;
                acceptingInput = true;
            }
        }
        return snapshot(now, false);
    }

    public synchronized Snapshot move(Turn turn, List<Integer> cells) {
        long now = clock.getAsLong();
        if (finishReason != null) return snapshot(now, false);
        requireCurrentTurn(turn);
        if (!acceptingInput) throw new InvalidTurn("Wait for input to open.");
        if (expireIfNeeded(now)) return snapshot(now, false);

        if (!expected.get(inputCount).matches(cells)) {
            finish(FinishReason.WRONG_INPUT);
            return snapshot(now, false);
        }
        if (inputCount + 1 < expected.size()) {
            inputCount++;
            return snapshot(now, false);
        }
        long timeLeft = remainingAt(now);
        if (phase == Phase.RED_INPUT) {
            remainingNanos = timeLeft;
            acceptingInput = false;
            phase = Phase.ORANGE_INPUT;
            expected = stepsOf(Flash.Color.ORANGE);
            inputCount = 0;
            return snapshot(now, false);
        }

        RecordRules.RoundScore earned = RecordRules.score(round, steps, definition.rule().splitsColors(),
                INPUT_WINDOW_NANOS - timeLeft);
        beginRound(round + 1);
        score += earned.points();
        lastRoundScore = earned;
        return snapshot(now, true);
    }

    public synchronized Snapshot timeout(Turn turn) {
        long now = clock.getAsLong();
        if (finishReason == null && turn.round() == round && turn.phase() == phase) expireIfNeeded(now);
        return snapshot(now, false);
    }

    public synchronized Snapshot quit() {
        long now = clock.getAsLong();
        if (finishReason == null && !expireIfNeeded(now)) finish(FinishReason.QUIT);
        return snapshot(now, false);
    }

    private void beginRound(int nextRound) {
        StageDefinition nextDefinition = RecordRules.round(nextRound);
        List<FlashStep> nextSteps = List.copyOf(generateSteps.apply(nextDefinition));
        round = nextRound;
        definition = nextDefinition;
        steps = nextSteps;
        phase = definition.rule().splitsColors() ? Phase.RED_INPUT : Phase.CLASSIC_INPUT;
        expected = phase == Phase.RED_INPUT ? stepsOf(Flash.Color.RED) : steps;
        inputCount = 0;
        remainingNanos = INPUT_WINDOW_NANOS;
        acceptingInput = false;
    }

    private List<FlashStep> stepsOf(Flash.Color color) {
        return steps.stream().filter(step -> step.color() == color).toList();
    }

    private void requireCurrentTurn(Turn turn) {
        if (turn.round() != round || turn.phase() != phase) {
            throw new InvalidTurn("This input belongs to another round or color.");
        }
    }

    private long remainingAt(long now) {
        return acceptingInput ? Math.max(0, remainingNanos - (now - startedAt)) : remainingNanos;
    }

    private boolean expireIfNeeded(long now) {
        if (acceptingInput && remainingAt(now) == 0) {
            finish(FinishReason.TIMEOUT);
            return true;
        }
        return false;
    }

    private void finish(FinishReason reason) {
        if (reason != FinishReason.QUIT) personalBest = saveBest.apply(score, round - 1);
        finishReason = reason;
        remainingNanos = 0;
        acceptingInput = false;
    }

    private Snapshot snapshot(long now, boolean showSteps) {
        long milliseconds = Math.ceilDiv(remainingAt(now), 1_000_000);
        return new Snapshot(id, round, round - 1, score, definition.rule(), definition.simultaneousSteps(),
                phase, inputCount, expected.size(), milliseconds, acceptingInput, finishReason,
                lastRoundScore, personalBest, showSteps ? steps : null);
    }

    public enum Phase { CLASSIC_INPUT, RED_INPUT, ORANGE_INPUT }

    public enum FinishReason { WRONG_INPUT, TIMEOUT, QUIT }

    public record Turn(int round, Phase phase) {
    }

    public record Snapshot(
            UUID gameId, int round, int clearedRounds, long score, StageDefinition.Rule rule,
            int simultaneousSteps, Phase phase, int inputCount, int inputTotal, long remainingMs,
            boolean acceptingInput, FinishReason finishReason, RecordRules.RoundScore lastRoundScore,
            Long personalBest, List<FlashStep> steps
    ) {
    }

    static final class InvalidTurn extends IllegalStateException {
        InvalidTurn(String message) {
            super(message);
        }
    }
}
