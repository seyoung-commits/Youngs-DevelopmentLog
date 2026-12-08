package com.young.inablink.story;

public record StageDefinition(
        String id, Rule rule, int flashCount, boolean boss, String nextStageId,
        int simultaneousSteps, boolean consecutiveSimultaneous
) {

    public StageDefinition(String id, Rule rule, int flashCount, boolean boss, String nextStageId) {
        this(id, rule, flashCount, boss, nextStageId, 0, false);
    }

    public int requiredPlays() {
        return boss ? 5 : 3;
    }

    public enum Rule {
        CLASSIC(false),
        COLOR_SPLIT(true),
        SIMULTANEOUS(false),
        COLOR_SPLIT_SIMULTANEOUS(true);

        private final boolean splitsColors;

        Rule(boolean splitsColors) {
            this.splitsColors = splitsColors;
        }

        public boolean splitsColors() {
            return splitsColors;
        }
    }
}
