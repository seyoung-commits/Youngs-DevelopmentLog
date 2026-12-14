package com.young.inablink.auth.config;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.web.filter.OncePerRequestFilter;

// Local single-server budget. Do not trust client-supplied forwarding headers.
final class AuthThrottle extends OncePerRequestFilter {
    private record Bucket(long minute, int count) {}
    private final Map<String, Bucket> attempts = new LinkedHashMap<>();

    private synchronized boolean allowed(String ip, long minute) {
        Bucket previous = attempts.get(ip);
        if (previous == null && attempts.size() >= 4096) attempts.remove(attempts.keySet().iterator().next());
        int count = previous == null || previous.minute() != minute ? 1 : previous.count() + 1;
        attempts.put(ip, new Bucket(minute, count));
        return count <= 20;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws IOException, ServletException {
        String path = req.getServletPath();
        if ("POST".equals(req.getMethod()) && (path.equals("/api/auth/login") || path.equals("/api/auth/register"))) {
            if (!allowed(req.getRemoteAddr(), System.currentTimeMillis() / 60_000L)) {
                res.setHeader("Retry-After", "60");
                res.setStatus(429);
                return;
            }
            if (req.getContentLengthLong() > 8192) {
                res.setStatus(413);
                return;
            }
        }
        chain.doFilter(req, res);
    }
}
