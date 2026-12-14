package com.young.inablink.auth.dto;

public record UserProfile(Long id, String loginId, String nickname, int clearedStages, Long bestScore) {
}
