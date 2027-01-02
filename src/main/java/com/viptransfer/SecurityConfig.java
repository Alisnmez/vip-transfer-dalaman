package com.viptransfer;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;

import java.util.UUID;
import java.util.List;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.cors.CorsConfigurationSource;

@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        HttpSessionCsrfTokenRepository csrfRepository = new HttpSessionCsrfTokenRepository();
        csrfRepository.setHeaderName("X-CSRF-TOKEN");
        CsrfTokenRequestAttributeHandler csrfHandler = new CsrfTokenRequestAttributeHandler();
        // An explicit Authorization header plus a non-simple custom header is required
        // for stateless admin mutations. Browser forms cannot produce this request,
        // and cross-origin scripts must pass the strict CORS preflight first.
        // Never exempt cookie-only requests from CSRF validation.
        RequestMatcher explicitAdminRequest = request -> {
            String authorization = request.getHeader("Authorization");
            if (authorization == null || !authorization.startsWith("Basic ")
                    || !"1".equals(request.getHeader("X-Admin-Request"))) {
                return false;
            }
            return new AntPathRequestMatcher("/bookings/*", "PUT").matches(request)
                    || new AntPathRequestMatcher("/bookings/dispatch/*/*", "PUT").matches(request)
                    || new AntPathRequestMatcher("/bookings/*/status", "PATCH").matches(request)
                    || new AntPathRequestMatcher("/bookings/management-requests/*", "PATCH").matches(request)
                    || new AntPathRequestMatcher("/bookings/management-requests/*/cancel-booking", "POST").matches(request)
                    || new AntPathRequestMatcher("/route-prices", "PUT").matches(request)
                    || new AntPathRequestMatcher("/route-prices/bulk/preview", "POST").matches(request)
                    || new AntPathRequestMatcher("/route-prices/bulk", "PUT").matches(request)
                    || new AntPathRequestMatcher("/route-prices/history/*/restore", "PUT").matches(request)
                    || new AntPathRequestMatcher("/reviews/moderation", "PATCH").matches(request)
                    || new AntPathRequestMatcher("/reviews/*/moderation", "PATCH").matches(request)
                    || new AntPathRequestMatcher("/admin/partners", "POST").matches(request)
                    || new AntPathRequestMatcher("/admin/partners/*", "PUT").matches(request)
                    || new AntPathRequestMatcher("/admin/partners/*/archive", "POST").matches(request)
                    || new AntPathRequestMatcher("/admin/partner-program/*/bookings/*", "POST").matches(request)
                    || new AntPathRequestMatcher("/admin/partner-program/*/access", "POST").matches(request)
                    || new AntPathRequestMatcher("/admin/partner-program/*/payments", "POST").matches(request)
                    || new AntPathRequestMatcher("/admin/partner-program/*/reports", "POST").matches(request)
                    || new AntPathRequestMatcher("/admin/partner-program/campaigns", "POST").matches(request)
                    || new AntPathRequestMatcher("/admin/partner-program/applications/*", "POST").matches(request)
                    || new AntPathRequestMatcher("/admin/pricing-offers", "POST").matches(request)
                    || new AntPathRequestMatcher("/admin/pricing-offers/*", "PUT").matches(request)
                    || new AntPathRequestMatcher("/admin/session/logout", "POST").matches(request);
        };
        return http
                .csrf(csrf -> csrf.csrfTokenRepository(csrfRepository)
                        .csrfTokenRequestHandler(csrfHandler)
                        .ignoringRequestMatchers(
                                new AntPathRequestMatcher("/admin/session/login", "POST"),
                                new AntPathRequestMatcher("/bookings", "POST"),
                                new AntPathRequestMatcher("/bookings/public-lookup", "POST"),
                                new AntPathRequestMatcher("/bookings/management-requests", "POST"),
                                new AntPathRequestMatcher("/reviews", "POST"),
                                new AntPathRequestMatcher("/partner-applications", "POST"),
                                // No cookie or admin authority is accepted as partner proof.
                                new AntPathRequestMatcher("/partner-portal/statement", "POST"),
                                explicitAdminRequest))
                .securityContext(context -> context.securityContextRepository(securityContextRepository()))
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .authorizeHttpRequests(requests -> requests
                        .requestMatchers(HttpMethod.POST, "/partner-portal/statement").permitAll()
                        .requestMatchers("/partner-portal/**").denyAll()
                        .requestMatchers(HttpMethod.POST, "/partner-applications").permitAll()
                        .requestMatchers(HttpMethod.GET, "/partner-campaigns").permitAll()
                        .requestMatchers("/admin/partner-program/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/route-prices").permitAll()
                        .requestMatchers(HttpMethod.PUT, "/route-prices").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/route-prices/bulk/preview").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/route-prices/bulk").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/route-prices/history", "/route-prices/history/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/route-prices/history/*/restore").hasRole("ADMIN")
                        .requestMatchers("/route-prices/**").denyAll()
                        .requestMatchers(HttpMethod.POST, "/bookings").permitAll()
                        .requestMatchers(HttpMethod.POST, "/bookings/public-lookup").permitAll()
                        .requestMatchers(HttpMethod.POST, "/bookings/management-requests").permitAll()
                        .requestMatchers(HttpMethod.GET, "/bookings/management-requests", "/bookings/management-requests/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PATCH, "/bookings/management-requests/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/bookings/management-requests/*/cancel-booking").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/reviews").permitAll()
                        .requestMatchers(HttpMethod.GET, "/reviews").permitAll()
                        .requestMatchers("/reviews/moderation", "/reviews/*/moderation").hasRole("ADMIN")
                        .requestMatchers("/reviews/**").denyAll()
                        // Customer support uses external messaging, not public booking APIs.
                        .requestMatchers("/bookings/support/**").denyAll()
                        .requestMatchers(HttpMethod.DELETE, "/bookings/**").denyAll()
                        .requestMatchers(HttpMethod.GET, "/admin/session/csrf").permitAll()
                        .requestMatchers(HttpMethod.GET, "/admin/auth-check").permitAll()
                        .requestMatchers(HttpMethod.POST, "/admin/session/login").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/admin/session/logout").hasRole("ADMIN")
                        .requestMatchers("/bookings", "/bookings/**").hasRole("ADMIN")
                        .requestMatchers("/admin/partners", "/admin/partners/**", "/admin/pricing-offers", "/admin/pricing-offers/**").hasRole("ADMIN")
                        .anyRequest().permitAll())
                // API clients handle 401 in the site form. Never open a native password prompt.
                .httpBasic(basic -> basic.authenticationEntryPoint(
                        new org.springframework.security.web.authentication.HttpStatusEntryPoint(
                                org.springframework.http.HttpStatus.UNAUTHORIZED)))
                .build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @Value("${app.frontend.origin:http://localhost:5173}") String frontendOrigin) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of(frontendOrigin));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Idempotency-Key", "X-CSRF-TOKEN", "X-Admin-Request"));
        config.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/bookings/**", config);
        source.registerCorsConfiguration("/bookings", config);
        source.registerCorsConfiguration("/admin/auth-check", config);
        source.registerCorsConfiguration("/admin/session/**", config);
        source.registerCorsConfiguration("/reviews", config);
        source.registerCorsConfiguration("/reviews/**", config);
        source.registerCorsConfiguration("/route-prices", config);
        source.registerCorsConfiguration("/route-prices/bulk/preview", config);
        source.registerCorsConfiguration("/route-prices/bulk", config);
        source.registerCorsConfiguration("/route-prices/history", config);
        source.registerCorsConfiguration("/route-prices/history/**", config);
        source.registerCorsConfiguration("/admin/partner-program/**", config);
        source.registerCorsConfiguration("/partner-portal/statement", config);
        source.registerCorsConfiguration("/partner-applications", config);
        source.registerCorsConfiguration("/partner-campaigns", config);
        source.registerCorsConfiguration("/admin/partners", config);
        source.registerCorsConfiguration("/admin/partners/**", config);
        source.registerCorsConfiguration("/admin/pricing-offers", config);
        source.registerCorsConfiguration("/admin/pricing-offers/**", config);
        source.registerCorsConfiguration("/campaigns", config);
        source.registerCorsConfiguration("/campaigns/quote", config);
        return source;
    }

    @Bean
    public SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public UserDetailsService userDetailsService(
            @Value("${app.admin.username:admin}") String username,
            @Value("${app.admin.password:}") String configuredPassword,
            PasswordEncoder encoder) {
        // Without a configured password, admin access remains locked.
        String password = configuredPassword.isBlank() ? UUID.randomUUID().toString() : configuredPassword;
        return new InMemoryUserDetailsManager(
                User.withUsername(username)
                        .password(encoder.encode(password))
                        .roles("ADMIN")
                        .build());
    }
}
