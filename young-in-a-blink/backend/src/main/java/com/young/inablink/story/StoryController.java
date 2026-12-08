package com.young.inablink.story;

import java.security.Principal;
import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/story")
public class StoryController {

    private final StoryProgressService storyProgress;

    public StoryController(StoryProgressService storyProgress) {
        this.storyProgress = storyProgress;
    }

    @GetMapping("/stages")
    public List<StoryProgressService.StageStatus> listStages(Principal principal) {
        return storyProgress.listStages(storyProgress.userId(principal));
    }
}
