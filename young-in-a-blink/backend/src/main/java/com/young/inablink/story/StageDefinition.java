package com.young.inablink.story;

public record StageDefinition(String id, Rule rule, int flashCount, boolean boss, String nextStageId) {

    public int requiredPlays() {
        return boss ? 5 : 3;
    }

    public enum Rule {
        CLASSIC,
        COLOR_SPLIT
    }
}
