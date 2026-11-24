# tests/integration/post-fragments-unauthenticated.hurl
# Posting a fragment without credentials should produce a 401
POST http://localhost:8080/v1/fragments
Content-Type: text/plain
`This should not be created`

HTTP/1.1 401

# Posting with the wrong password should also produce a 401
POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com:wrong-password
`This should not be created`

HTTP/1.1 401
