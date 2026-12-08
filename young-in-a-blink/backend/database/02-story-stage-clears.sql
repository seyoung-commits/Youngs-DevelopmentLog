CREATE TABLE IF NOT EXISTS in_a_blink.story_stage_clears (
    user_id BIGINT NOT NULL,
    stage_id VARCHAR(16) NOT NULL,
    cleared_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (user_id, stage_id),
    CONSTRAINT fk_story_stage_clears_user FOREIGN KEY (user_id) REFERENCES in_a_blink.users (id) ON DELETE CASCADE
)
    ENGINE = InnoDB
    DEFAULT CHARACTER SET = utf8mb4
    COLLATE = utf8mb4_0900_ai_ci;
