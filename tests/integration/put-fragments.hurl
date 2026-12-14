# tests/integration/put-fragments.hurl
# PUT /v1/fragments/:id replaces a fragment's data, but never its type

# 1. POST a text fragment to update
POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`original data`

HTTP/1.1 201
[Captures]
url: header "Location"
id: jsonpath "$.fragment.id"
created: jsonpath "$.fragment.created"

# 2. PUT new data with the same type: 200 with the updated metadata
PUT {{url}}
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`This is updated data`

HTTP/1.1 200
[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.id" == {{id}}
jsonpath "$.fragment.type" == "text/plain"
jsonpath "$.fragment.created" == {{created}}
# 20 is the length of 'This is updated data'
jsonpath "$.fragment.size" == 20

# 3. GET returns the new data
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
[Asserts]
body == "This is updated data"

# 4. A different charset for the same media type is allowed
PUT {{url}}
Content-Type: text/plain; charset=utf-8
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`charset update`

HTTP/1.1 200

# 5. Changing the type is not allowed: 400
PUT {{url}}
Content-Type: text/markdown
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`# Markdown now?`

HTTP/1.1 400
[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 400

# 6. An unsupported type: 415
PUT {{url}}
Content-Type: application/x-unsupported
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`nope`

HTTP/1.1 415

# 7. A fragment that doesn't exist: 404
PUT http://localhost:8080/v1/fragments/no-such-fragment
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`nope`

HTTP/1.1 404
[Asserts]
jsonpath "$.error.code" == 404

# 8. Another user can't update it: 404, not 403
PUT {{url}}
Content-Type: text/plain
[BasicAuth]
test-user2@fragments-testing.com:test-password2
`hacked`

HTTP/1.1 404

# 9. No credentials: 401
PUT {{url}}
Content-Type: text/plain
`nope`

HTTP/1.1 401
