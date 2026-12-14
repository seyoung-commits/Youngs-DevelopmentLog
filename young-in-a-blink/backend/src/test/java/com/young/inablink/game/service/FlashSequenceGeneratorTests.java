package com.young.inablink.game.service;

import java.util.List;
import java.util.Random;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

import com.young.inablink.game.domain.Flash;
import com.young.inablink.game.domain.FlashStep;
import com.young.inablink.story.StageCatalog;
import com.young.inablink.story.StageDefinition;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FlashSequenceGeneratorTests {

    private final StageCatalog stages = new StageCatalog();
    private final FlashSequenceGenerator generator = new FlashSequenceGenerator();

    @Test
    void worldThreeUsesTheFixedPairCountAndOnlyAllowsConsecutivePairsLate() {
        boolean sawConsecutivePairs = false;
        for (int round = 1; round <= 7; round++) {
            StageDefinition stage = stages.find("3-" + round).orElseThrow();
            for (int seed = 0; seed < 32; seed++) {
                List<FlashStep> steps = generator.generate(stage, new Random(seed));
                List<Integer> pairIndexes = IntStream.range(0, steps.size())
                        .filter(index -> steps.get(index).cells().size() == 2)
                        .boxed()
                        .toList();
                assertEquals(stage.flashCount(), steps.size());
                assertEquals(round <= 3 ? 1 : 2, pairIndexes.size());
                if (pairIndexes.size() == 2 && pairIndexes.get(1) - pairIndexes.get(0) == 1) {
                    assertTrue(round >= 5);
                    sawConsecutivePairs = true;
                }
            }
        }
        assertTrue(sawConsecutivePairs);
    }

    @Test
    void combinedBossHasOnePairOfEachColor() {
        StageDefinition boss = stages.find("3-7").orElseThrow();
        for (int seed = 0; seed < 32; seed++) {
            Set<Flash.Color> colors = generator.generate(boss, new Random(seed)).stream()
                    .filter(step -> step.cells().size() == 2)
                    .map(FlashStep::color)
                    .collect(Collectors.toSet());
            assertEquals(Set.of(Flash.Color.RED, Flash.Color.ORANGE), colors);
        }
    }
}
