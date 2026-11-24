# tests/integration/post-fragments-unsupported-type.hurl
# Posting a fragment with an unsupported Content-Type should produce a 415
POST http://localhost:8080/v1/fragments
Content-Type: application/x-unsupported
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`This type is not supported`

HTTP/1.1 415
[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 415
