# tests/integration/post-fragments-charset.hurl
# Posting a fragment whose Content-Type includes a charset should work,
# and the full type (with charset) should be returned when doing a GET
POST http://localhost:8080/v1/fragments
Content-Type: text/plain; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`Fragment with a charset`

# 1. The fragment is created, and its type keeps the charset
HTTP/1.1 201
[Asserts]
header "Location" matches "^http:\/\/localhost:8080\/v1\/fragments\/[A-Za-z0-9_-]+$"
jsonpath "$.status" == "ok"
jsonpath "$.fragment.type" == "text/plain; charset=utf-8"
jsonpath "$.fragment.size" == 23
[Captures]
url: header "Location"

# 2. GET the fragment back, and confirm the charset is in the Content-Type
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: text/plain; charset=utf-8
[Asserts]
body == "Fragment with a charset"

# 3. The fragment's metadata should also report the type with the charset
GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "text/plain; charset=utf-8"
