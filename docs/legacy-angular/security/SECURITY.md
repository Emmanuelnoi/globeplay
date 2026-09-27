# Security Policy

## Supported Versions

We release patches for security vulnerabilities for the following versions:

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

---

## Reporting a Vulnerability

We take the security of 3D Global Dashboard seriously. If you discover a security vulnerability, please follow these steps:

### 1. **Do Not** Open a Public Issue

Please **do not** report security vulnerabilities through public GitHub issues, discussions, or pull requests.

### 2. Report Privately

Send your vulnerability report to: **your-security-email@example.com**

Include the following information:

- **Type of vulnerability** (e.g., XSS, CSRF, SQL injection, etc.)
- **Full paths** of source file(s) related to the vulnerability
- **Location** of the affected source code (tag/branch/commit or direct URL)
- **Step-by-step instructions** to reproduce the issue
- **Proof-of-concept or exploit code** (if possible)
- **Impact** of the vulnerability (what an attacker could achieve)
- **Your name/pseudonym** for acknowledgment (optional)

### 3. Response Timeline

- **Initial Response**: Within 48 hours
- **Severity Assessment**: Within 7 days
- **Fix Timeline**: Depends on severity
  - **Critical**: 1-7 days
  - **High**: 7-14 days
  - **Medium**: 14-30 days
  - **Low**: 30-90 days

### 4. Disclosure Policy

- We will coordinate with you on the disclosure timeline
- We will credit you in the security advisory (if desired)
- We prefer coordinated disclosure after a fix is available

---

## Security Measures

### Current Security Implementations

#### 1. **Content Security Policy (CSP)**

Our application implements strict CSP headers to prevent XSS attacks:

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com;
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: https: blob:;
  connect-src 'self' https://api.gbif.org https://api.worldbank.org;
  worker-src 'self' blob:;
  frame-ancestors 'none';
```

#### 2. **Security Headers**

All responses include security headers:

- **X-Frame-Options**: DENY (prevents clickjacking)
- **X-Content-Type-Options**: nosniff (prevents MIME sniffing)
- **X-XSS-Protection**: 1; mode=block (legacy XSS protection)
- **Referrer-Policy**: strict-origin-when-cross-origin
- **Permissions-Policy**: Restricts browser features

#### 3. **Dependency Security**

- **Automated audits**: pnpm audit runs on every dependency update
- **Vulnerability scanning**: GitHub Dependabot enabled
- **Override strategy**: Critical vulnerabilities patched via pnpm overrides
- **Current status**: 1 low-severity dev-only vulnerability (accepted risk)

#### 4. **Input Validation**

- All user inputs are validated and sanitized
- TypeScript strict mode enforced (no `any` types)
- Angular's built-in XSS protection utilized

#### 5. **Authentication & Authorization**

- Currently no authentication required (public data visualization)
- Future authentication will use industry-standard practices (OAuth 2.0, JWT)

#### 6. **Data Privacy**

- **No personal data collected** without analytics
- **Optional analytics**: Google Analytics (opt-in)
- **Local storage only**: IndexedDB for quiz stats (client-side only)
- **No server-side data**: Fully client-side application

---

## Security Best Practices for Contributors

### Code Review Requirements

1. **No sensitive data in code**:
   - No API keys, passwords, or tokens
   - Use environment variables for secrets
   - Never commit `.env` files

2. **Validate all inputs**:
   - Sanitize user input
   - Use TypeScript types for validation
   - Implement proper error handling

3. **Use secure dependencies**:
   - Run `pnpm audit` before submitting PRs
   - Update dependencies regularly
   - Avoid deprecated packages

4. **Follow secure coding practices**:
   - No `eval()` or `Function()` constructors
   - Avoid `innerHTML` (use `textContent` or Angular templates)
   - Use parameterized queries (if database added)
   - Implement CSRF protection (if authentication added)

### Security Checklist for PRs

- [ ] No credentials or sensitive data in code
- [ ] All inputs validated and sanitized
- [ ] Dependencies scanned for vulnerabilities
- [ ] No eval() or similar dangerous functions
- [ ] Error messages don't leak sensitive information
- [ ] Security headers maintained
- [ ] CSP policy not weakened

---

## Known Security Considerations

### 1. Client-Side Data Storage

**Risk**: Quiz statistics stored in IndexedDB (client-side)

**Mitigation**:

- Data is non-sensitive (game scores)
- No personal information stored
- Users can clear data anytime
- No server-side persistence

**Status**: ✅ Acceptable for current use case

### 2. Third-Party APIs

**APIs Used**:

- GBIF API (bird migration data)
- World Bank API (economic data)
- REST Countries API (country metadata)

**Risks**:

- API availability
- Data integrity
- Rate limiting

**Mitigation**:

- Client-side caching (7-day TTL)
- Error handling for API failures
- Rate limiting implemented
- No sensitive data exchanged

**Status**: ✅ Low risk (public data APIs)

### 3. Development Dependencies

**Current Vulnerabilities**:

- 1 moderate severity in `request` package (dev-only)
  - Path: headless-gl → node-gyp → request
  - Impact: None (development dependency only)
  - Fix: Not available (deprecated package)
  - Status: **Accepted Risk**

**Mitigation**:

- Not included in production builds
- WebGL testing only
- Monitored for updates

### 4. Browser-Based Attacks

**Protections**:

- ✅ XSS: CSP headers + Angular sanitization
- ✅ Clickjacking: X-Frame-Options: DENY
- ✅ MIME sniffing: X-Content-Type-Options: nosniff
- ✅ CSRF: Not applicable (no authentication/forms)

---

## Security Audit History

### 2025-10-19: Initial Security Audit

**Findings**:

- 9 vulnerabilities identified (1 critical, 5 high, 3 moderate)
- All production vulnerabilities resolved
- 1 dev-only vulnerability accepted

**Actions Taken**:

- Applied pnpm overrides for 8 vulnerabilities
- Updated security headers
- Implemented CSP policy
- Documented accepted risks

**Result**: ✅ Production-ready security posture

---

## Security Contact

For security-related questions or concerns:

- **Email**: your-security-email@example.com
- **PGP Key**: [Link to public key] (optional)
- **Response Time**: Within 48 hours

---

## Acknowledgments

We would like to thank the following individuals for responsibly disclosing security vulnerabilities:

- _No vulnerabilities reported yet_

---

## References

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Angular Security Guide](https://angular.io/guide/security)
- [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)
- [Security Headers](https://securityheaders.com/)

---

**Last Updated**: 2025-10-19
**Version**: 1.0.0
