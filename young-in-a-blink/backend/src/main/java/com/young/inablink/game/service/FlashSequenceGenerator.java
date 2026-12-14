package com.young.inablink.game.service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;
import java.util.stream.IntStream;

import org.springframework.stereotype.Component;

import com.young.inablink.game.domain.Flash;
import com.young.inablink.game.domain.FlashStep;
import com.young.inablink.story.StageDefinition;

@Component
public class FlashSequenceGenerator {

    public List<FlashStep> generate(StageDefinition stage, Random random) {
        List<Integer> pairedSteps = choosePairs(stage, random);
        List<Flash.Color> colors = chooseColors(stage, pairedSteps, random);
        List<FlashStep> steps = new ArrayList<>();

        for (int index = 0; index < stage.flashCount(); index++) {
            int first = random.nextInt(1, Flash.CELL_COUNT + 1);
            List<Integer> cells = List.of(first);
            if (pairedSteps.contains(index)) {
                int second = random.nextInt(1, Flash.CELL_COUNT);
                cells = List.of(first, second >= first ? second + 1 : second);
            }
            steps.add(new FlashStep(cells, colors.get(index)));
        }
        return List.copyOf(steps);
    }

    private List<Integer> choosePairs(StageDefinition stage, Random random) {
        List<Integer> candidates = new ArrayList<>(IntStream.range(0, stage.flashCount()).boxed().toList());
        List<Integer> pairs = new ArrayList<>();
        for (int count = 0; count < stage.simultaneousSteps(); count++) {
            int index = candidates.remove(random.nextInt(candidates.size()));
            pairs.add(index);
            if (!stage.consecutiveSimultaneous()) {
                candidates.removeIf(candidate -> Math.abs(candidate - index) == 1);
            }
        }
        return pairs;
    }

    private List<Flash.Color> chooseColors(StageDefinition stage, List<Integer> pairedSteps, Random random) {
        if (!stage.rule().splitsColors()) {
            return Collections.nCopies(stage.flashCount(), Flash.Color.ORANGE);
        }
        List<Flash.Color> colors = new ArrayList<>();
        for (int index = 0; index < stage.flashCount(); index++) {
            colors.add(index % 2 == 0 ? Flash.Color.RED : Flash.Color.ORANGE);
        }
        Collections.shuffle(colors, random);

        if (pairedSteps.size() == 2) {
            int first = pairedSteps.get(0);
            int second = pairedSteps.get(1);
            if (colors.get(first) == colors.get(second)) {
                Flash.Color otherColor = colors.get(first) == Flash.Color.RED ? Flash.Color.ORANGE : Flash.Color.RED;
                Collections.swap(colors, second, colors.indexOf(otherColor));
            }
        }
        return colors;
    }
}
