package com.young.inablink.record;

import java.util.List;

import com.young.inablink.game.domain.FlashStep;
import com.young.inablink.story.StageDefinition;

import static com.young.inablink.story.StageDefinition.Rule.CLASSIC;
import static com.young.inablink.story.StageDefinition.Rule.COLOR_SPLIT;
import static com.young.inablink.story.StageDefinition.Rule.COLOR_SPLIT_SIMULTANEOUS;
import static com.young.inablink.story.StageDefinition.Rule.SIMULTANEOUS;

public final class RecordRules {

    private RecordRules() {
    }

    static StageDefinition round(int round) {
        int flashCount = 2 + (round - 1) / 2;
        if (round < 5) {
            return new StageDefinition("record", CLASSIC, flashCount, false, null);
        }
        if (round < 9) {
            return new StageDefinition("record", COLOR_SPLIT, flashCount, false, null);
        }
        int pairs = round < 11 ? 1 : 2;
        StageDefinition.Rule rule = round < 13 ? SIMULTANEOUS : COLOR_SPLIT_SIMULTANEOUS;
        return new StageDefinition("record", rule, flashCount, false, null, pairs, pairs == 2);
    }

    static RoundScore score(int round, List<FlashStep> steps, boolean splitColors, long elapsedNanos) {
        long base = 100L + 20L * (round - 1);
        int gimmicks = (splitColors ? 1 : 0)
                + (int) steps.stream().filter(step -> step.cells().size() == 2).count();
        int cells = steps.stream().mapToInt(step -> step.cells().size()).sum();
        double averageSeconds = elapsedNanos / 1_000_000_000.0 / cells;
        double speedMultiplier = 1.0 + 0.20 * Math.clamp((1.2 - averageSeconds) / 0.8, 0.0, 1.0);
        double gimmickMultiplier = Math.pow(1.8, gimmicks);
        long points = Math.round(base * gimmickMultiplier * speedMultiplier);
        return new RoundScore(base, gimmicks, gimmickMultiplier, speedMultiplier, points);
    }

    public record RoundScore(
            long base, int gimmicks, double gimmickMultiplier, double speedMultiplier, long points
    ) {
    }
}
