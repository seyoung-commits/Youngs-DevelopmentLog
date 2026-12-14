CREATE TABLE IF NOT EXISTS in_a_blink.record_best_scores (
    user_id BIGINT NOT NULL,
    score BIGINT NOT NULL,
    cleared_rounds INT NOT NULL,
    achieved_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (user_id),
    KEY ix_record_best_ranking (score DESC, achieved_at ASC, user_id ASC),
    CONSTRAINT fk_record_best_user FOREIGN KEY (user_id) REFERENCES in_a_blink.users (id) ON DELETE CASCADE
)
    ENGINE = InnoDB
    DEFAULT CHARACTER SET = utf8mb4
    COLLATE = utf8mb4_0900_ai_ci;
