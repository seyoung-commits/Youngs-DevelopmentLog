package com.young.inablink.game.domain;

import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

import com.young.inablink.story.StageDefinition;

public class Game {

    private final UUID id;
    private final StageDefinition stage;
    private final Long userId;
    private List<Flash> sequence;
    private List<Integer> expectedCells;
    private Phase phase;
    private int inputCount;
    private int completedPlays;

    public Game(UUID id, StageDefinition stage, Long userId, List<Flash> sequence) {
        this.id = id;
        this.stage = stage;
        this.userId = userId;
        startPlay(sequence);
    }

    private void startPlay(List<Flash> sequence) {
        this.sequence = List.copyOf(sequence);
        inputCount = 0;

        if (stage.rule() == StageDefinition.Rule.CLASSIC) {
            phase = Phase.CLASSIC_INPUT;
            expectedCells = this.sequence.stream().map(Flash::cell).toList();
        } else {
            phase = Phase.RED_INPUT;
            expectedCells = cellsOf(Flash.Color.RED);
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

    public synchronized List<Flash> sequence() {
        return sequence;
    }

    public synchronized Progress progress() {
        int requiredPlays = stage.requiredPlays();
        int currentPlay = Math.min(completedPlays + 1, requiredPlays);
        return new Progress(phase, inputCount, expectedCells.size(), currentPlay, completedPlays, requiredPlays);
    }

    public synchronized PressResult press(int cell, Supplier<List<Flash>> nextSequence, Runnable saveClear) {
        if (phase == Phase.CLEARED || phase == Phase.FAILED) {
            throw new FinishedException();
        }

        if (cell != expectedCells.get(inputCount)) {
            phase = Phase.FAILED;
            return new PressResult(progress(), null);
        }

        if (inputCount + 1 < expectedCells.size()) {
            inputCount++;
            return new PressResult(progress(), null);
        }

        if (phase == Phase.RED_INPUT) {
            phase = Phase.ORANGE_INPUT;
            expectedCells = cellsOf(Flash.Color.ORANGE);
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

        startPlay(nextSequence.get());
        completedPlays++;
        return new PressResult(progress(), sequence);
    }

    private List<Integer> cellsOf(Flash.Color color) {
        return sequence.stream()
                .filter(flash -> flash.color() == color)
                .map(Flash::cell)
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

    public record PressResult(Progress progress, List<Flash> nextSequence) {
    }

    public static class FinishedException extends IllegalStateException {
        public FinishedException() {
            super("This game has already ended.");
        }
    }
}
