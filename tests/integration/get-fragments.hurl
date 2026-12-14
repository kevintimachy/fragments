# tests/integration/get-fragments.hurl
# GET /v1/fragments, ?expand=1, /:id, /:id/metadata and their error cases

# 1. POST a fragment so the user has at least one
POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`list me`

HTTP/1.1 201
[Captures]
url: header "Location"
id: jsonpath "$.fragment.id"

# 2. The list of ids includes it
GET http://localhost:8080/v1/fragments
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragments" contains {{id}}

# 3. ?expand=1 returns full metadata objects
GET http://localhost:8080/v1/fragments?expand=1
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragments[?(@.id == '{{id}}')].type" == "text/plain"
jsonpath "$.fragments[?(@.id == '{{id}}')].size" == 7

# 4. GET /:id/metadata
GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.id" == {{id}}
jsonpath "$.fragment.size" == 7

# 5. Another user sees an empty list and can't read it
GET http://localhost:8080/v1/fragments
[BasicAuth]
test-user2@fragments-testing.com:test-password2

HTTP/1.1 200
[Asserts]
jsonpath "$.fragments" not contains {{id}}

GET {{url}}
[BasicAuth]
test-user2@fragments-testing.com:test-password2

HTTP/1.1 404

# 6. Unknown ids are 404 for data and metadata
GET http://localhost:8080/v1/fragments/no-such-fragment
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 404
[Asserts]
jsonpath "$.error.code" == 404

GET http://localhost:8080/v1/fragments/no-such-fragment/metadata
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 404

# 7. Without credentials: 401
GET http://localhost:8080/v1/fragments

HTTP/1.1 401
