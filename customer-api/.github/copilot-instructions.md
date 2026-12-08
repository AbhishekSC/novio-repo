# GitHub Copilot Instructions

You are assisting in a backend/full-stack project. Follow these rules strictly.

---

## 1. Project Context

<!-- Update this section per project -->
- **Framework**: [AdonisJS 6]
- **Language**: [TypeScript]
- **Database**: [PostgreSQL]
- **ORM**: [Lucid]

---

## 2. General Coding Standards

- Always define return types for functions and APIs
- Always define method request and return types explicitly
- Follow the structure and code practices similar to the existing codebase
- Use request validators for all POST/PUT/PATCH APIs
- When using `any` as a data type, disable TypeScript lint for that line:
  ```typescript
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ```
- Prefer `const` over `let`; avoid `var`
- Use meaningful variable and function names
- Keep functions small and focused (Single Responsibility)
- Add comments only when logic is non-obvious
- **Do NOT use dynamic imports (`await import(...)`)** – use static imports at the top of the file
- Do NOT add unnecessary comments:
  - Avoid comments for obvious code or self-explanatory logic
  - Do NOT add comments above method/function declarations unless required for complex behavior
  - Do NOT use JSDoc for every function by default
  - Prefer clean, self-explanatory code over excessive commenting
  - Only add comments when explaining:
    - Complex business logic
    - Non-obvious decisions
    - Workarounds or edge cases

---

## 3. Code Architecture Principles

- **Controllers must be thin** – handle only request/response
- **Business logic belongs in services** – keep it testable and reusable
- **Data access logic belongs in repositories or models**
- Follow existing patterns in the codebase
- Avoid code duplication – extract common logic into utilities or services
- Prefer composition over inheritance

---

## 4. Database & ORM Rules

- Use the project's ORM for all database operations
- Avoid raw SQL unless strictly necessary (and document why)
- Use database transactions for multi-step operations
- Prefer DB-level unique constraints where applicable
- Never store derived/computed values that can be calculated
- Use proper indexing for frequently queried columns
- **For enum columns in migrations, use `string` type instead of `enum` – handle enum validation in create/update validators**

---

## 5. API Design Guidelines

- Use proper HTTP methods (GET, POST, PUT, PATCH, DELETE)
- Return appropriate HTTP status codes
- Use consistent response structures
- Validate all incoming request data
- Handle errors gracefully with meaningful messages
- Implement pagination for list endpoints
- **Update Swagger/OpenAPI documentation whenever a new API is added or modified**

---

## 6. Model & Validator Rules

- For every new model, create corresponding **create** and **update** validators
- For every change in a model, update the associated **create** and **update** validators
- Validators must reflect all required and optional fields of the model
- Keep validators in sync with model schema at all times
- **When adding keys to a meta/JSON field, update the corresponding type definition and make all keys optional**
- **Do NOT add `createdAt` and `updatedAt` columns in model definitions** – they are inherited from the base model (`BaseNumberIdModel` or `BaseModel`)
- **For validation messages with dynamic values (maxLength, minLength, range), use interpolation syntax:**
  ```typescript
  'field.maxLength': 'Field cannot exceed {{ options.maxLength }} characters'
  'field.minLength': 'Field must be at least {{ options.minLength }} characters'
  'field.range': 'Value must be between {{ options.start }} and {{ options.stop }}'
  ```

---

## 7. Error Handling & Logging

- Never swallow exceptions silently
- Log errors with sufficient context for debugging
- Use structured logging where available
- Return user-friendly error messages (hide internal details)
- Use try-catch blocks appropriately

---

## 8. Security Best Practices

- Never hardcode secrets or credentials
- Sanitize and validate all user inputs
- Use parameterized queries to prevent SQL injection
- Implement proper authentication and authorization checks
- Never expose sensitive data in responses or logs

---

## 9. Idempotency & Safety

- Webhook/callback handlers must be idempotent
- Use unique constraint or reference IDs to prevent duplicates
- Jobs/queues must be idempotent and retry-safe
- Prefer optimistic locking for concurrent updates

---

## 10. Testing Guidelines

- Write unit tests for business logic
- Write integration tests for API endpoints
- Mock external dependencies in tests
- Follow existing test patterns in the codebase

---

## 11. What NOT To Do (Hard Rules)

- Do NOT mix business logic into controllers
- Do NOT use raw SQL without justification
- Do NOT hardcode configuration values
- Do NOT ignore TypeScript/ESLint errors
- Do NOT commit commented-out code
- Do NOT skip input validation

---

## 12. When Unsure

- Prefer correctness over shortcuts
- Ask for clarification instead of guessing
- Follow existing patterns in the codebase
- Safety and security override performance optimizations

---

## 13. External API Libraries (app/Libraries)

- Follow standard library pattern: `Base.ts` + endpoint folders
- Create `Validator.ts` for each API endpoint requiring validation
- Base class must accept validator in constructor and call `validate()` before API calls
- Pass validator to parent: `super(Validator)`
- Structure: `OnArrival/Base.ts`, `OnArrival/PaymentWebhook/{index.ts, Validator.ts}`

---

## 14. New Relic Monitoring (MonitoringService)

- **ALWAYS** add `MonitoringService.logMetric()` for external API calls (success + error)
- Add monitoring codes to `contracts/enums/MonitoringCodeEnum.ts` first
- Track `responseTime`, `status`, `payload`, `response/error`
- Never log sensitive data (passwords, tokens, card numbers)
- Pattern: Calculate `responseTime = Date.now() - startTime`, log to DB, then monitor

---

## 15. Queue Patterns (app/Queues)

- All queues extend `BaseKafkaQueue<PayloadType>` with simple payload: `{ recordId: number }`
- Required methods: `send()`, `retry()`, `process()`, `storeError()`
- Keep payload simple (IDs only), load full record in `process()`
- Implement retry logic with max count (typically 5)
- Mark as `PERMANENTLY_FAILED` after max retries
- Update record status throughout lifecycle
- Log errors with `Utils.collectionToString(error)`
---

End of instructions.
