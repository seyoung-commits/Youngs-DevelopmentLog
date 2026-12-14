package com.young.inablink.game.domain;

import java.util.List;
import java.util.Objects;

public record FlashStep(List<Integer> cells, Flash.Color color) {

    public FlashStep {
        cells = List.copyOf(cells);
        Objects.requireNonNull(color);
        if (cells.isEmpty() || cells.size() > 2 || cells.stream().distinct().count() != cells.size()
                || cells.stream().anyMatch(cell -> cell < 1 || cell > Flash.CELL_COUNT)) {
            throw new IllegalArgumentException("A flash must contain one or two different cells from 1 to 9.");
        }
    }

    public boolean matches(List<Integer> input) {
        return cells.size() == input.size() && input.containsAll(cells);
    }

    public static List<Flash> flatten(List<FlashStep> steps) {
        return steps.stream()
                .flatMap(step -> step.cells().stream().map(cell -> new Flash(cell, step.color())))
                .toList();
    }
}
