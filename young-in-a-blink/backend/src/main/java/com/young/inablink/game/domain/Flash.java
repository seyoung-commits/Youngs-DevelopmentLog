package com.young.inablink.game.domain;

public record Flash(int cell, Color color) {

    public static final int CELL_COUNT = 9;

    public enum Color {
        RED,
        ORANGE
    }
}
