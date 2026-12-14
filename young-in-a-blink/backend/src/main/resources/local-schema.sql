CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    login_id VARCHAR(50) NOT NULL UNIQUE,
    nickname VARCHAR(40) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE TABLE IF NOT EXISTS story_stage_clears (
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stage_id VARCHAR(16) NOT NULL,
    cleared_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP NOT NULL,
    PRIMARY KEY (user_id, stage_id)
);
CREATE TABLE IF NOT EXISTS record_best_scores (
    user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    score BIGINT NOT NULL,
    cleared_rounds INTEGER NOT NULL,
    achieved_at TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_record_best_ranking ON record_best_scores(score DESC, achieved_at, user_id);
