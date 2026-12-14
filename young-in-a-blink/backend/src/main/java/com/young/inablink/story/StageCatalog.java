package com.young.inablink.story;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Component;

import static com.young.inablink.story.StageDefinition.Rule.CLASSIC;
import static com.young.inablink.story.StageDefinition.Rule.COLOR_SPLIT;
import static com.young.inablink.story.StageDefinition.Rule.COLOR_SPLIT_SIMULTANEOUS;
import static com.young.inablink.story.StageDefinition.Rule.SIMULTANEOUS;

@Component
public class StageCatalog {

    private static final List<StageDefinition> STAGES = List.of(
            new StageDefinition("1-1", CLASSIC, 2, false, "1-2"),
            new StageDefinition("1-2", CLASSIC, 3, false, "1-3"),
            new StageDefinition("1-3", CLASSIC, 4, false, "1-4"),
            new StageDefinition("1-4", CLASSIC, 5, false, "1-5"),
            new StageDefinition("1-5", CLASSIC, 6, false, "1-6"),
            new StageDefinition("1-6", CLASSIC, 7, false, "1-7"),
            new StageDefinition("1-7", CLASSIC, 8, true, "2-1"),
            new StageDefinition("2-1", COLOR_SPLIT, 4, false, "2-2"),
            new StageDefinition("2-2", COLOR_SPLIT, 5, false, "2-3"),
            new StageDefinition("2-3", COLOR_SPLIT, 6, false, "2-4"),
            new StageDefinition("2-4", COLOR_SPLIT, 7, false, "2-5"),
            new StageDefinition("2-5", COLOR_SPLIT, 8, false, "2-6"),
            new StageDefinition("2-6", COLOR_SPLIT, 9, false, "2-7"),
            new StageDefinition("2-7", COLOR_SPLIT, 10, true, "3-1"),
            new StageDefinition("3-1", SIMULTANEOUS, 3, false, "3-2", 1, false),
            new StageDefinition("3-2", SIMULTANEOUS, 4, false, "3-3", 1, false),
            new StageDefinition("3-3", SIMULTANEOUS, 5, false, "3-4", 1, false),
            new StageDefinition("3-4", SIMULTANEOUS, 6, false, "3-5", 2, false),
            new StageDefinition("3-5", SIMULTANEOUS, 7, false, "3-6", 2, true),
            new StageDefinition("3-6", SIMULTANEOUS, 8, false, "3-7", 2, true),
            new StageDefinition("3-7", COLOR_SPLIT_SIMULTANEOUS, 9, true, null, 2, true)
    );

    public List<StageDefinition> list() {
        return STAGES;
    }

    public Optional<StageDefinition> find(String id) {
        return STAGES.stream()
                .filter(stage -> stage.id().equals(id))
                .findFirst();
    }
}
