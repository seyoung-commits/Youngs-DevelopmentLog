package com.young.inablink.game.domain;

import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

import com.young.inablink.story.StageDefinition;

public class Game {

    private final UUID id;
    private final StageDefinition stage;
    private final Long userId;
    private List<FlashStep> steps;
    private List<FlashStep> expectedSteps;
    private Phase phase;
    private int inputCount;
    private int completedPlays;

    public Game(UUID id, StageDefinition stage, Long userId, List<FlashStep> steps) {
        this.id = id;
        this.stage = stage;
        this.userId = userId;
        startPlay(steps);
    }

    private void startPlay(List<FlashStep> steps) {
        this.steps = List.copyOf(steps);
        inputCount = 0;

        if (stage.rule().splitsColors()) {
            phase = Phase.RED_INPUT;
            expectedSteps = stepsOf(Flash.Color.RED);
        } else {
            phase = Phase.CLASSIC_INPUT;
            expectedSteps = this.steps;
        }
    }

    public UUID id() {
        return id;
    }

    public StageDefinition stage() {
        return stage;
    }

    public Long userId() {
        return userId;
    }

    public synchronized List<FlashStep> steps() {
        return steps;
    }

    public synchronized Progress progress() {
        int requiredPlays = stage.requiredPlays();
        int currentPlay = Math.min(completedPlays + 1, requiredPlays);
        return new Progress(phase, inputCount, expectedSteps.size(), currentPlay, completedPlays, requiredPlays);
    }

    public synchronized PressResult press(List<Integer> cells, Supplier<List<FlashStep>> nextSteps, Runnable saveClear) {
        if (phase == Phase.CLEARED || phase == Phase.FAILED) {
            throw new FinishedException();
        }

        if (!expectedSteps.get(inputCount).matches(cells)) {
            phase = Phase.FAILED;
            return new PressResult(progress(), null);
        }

        if (inputCount + 1 < expectedSteps.size()) {
            inputCount++;
            return new PressResult(progress(), null);
        }

        if (phase == Phase.RED_INPUT) {
            phase = Phase.ORANGE_INPUT;
            expectedSteps = stepsOf(Flash.Color.ORANGE);
            inputCount = 0;
            return new PressResult(progress(), null);
        }

        if (completedPlays + 1 == stage.requiredPlays()) {
            // Commit the saved clear before accepting the final input so it can be retried on a write failure.
            saveClear.run();
            completedPlays++;
            inputCount++;
            phase = Phase.CLEARED;
            return new PressResult(progress(), null);
        }

        startPlay(nextSteps.get());
        completedPlays++;
        return new PressResult(progress(), steps);
    }

    private List<FlashStep> stepsOf(Flash.Color color) {
        return steps.stream()
                .filter(step -> step.color() == color)
                .toList();
    }

    public enum Phase {
        CLASSIC_INPUT,
        RED_INPUT,
        ORANGE_INPUT,
        CLEARED,
        FAILED
    }

    public record Progress(Phase phase, int inputCount, int inputTotal, int currentPlay, int completedPlays, int requiredPlays) {
    }

    public record PressResult(Progress progress, List<FlashStep> nextSteps) {
    }

    public static class FinishedException extends IllegalStateException {
        public FinishedException() {
            super("This game has already ended.");
        }
    }
}
