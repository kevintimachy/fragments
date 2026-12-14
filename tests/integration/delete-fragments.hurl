# tests/integration/delete-fragments.hurl
# DELETE /v1/fragments/:id removes a fragment and returns 204 with no body

# 1. POST a fragment to delete
POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`delete me`

HTTP/1.1 201
[Captures]
url: header "Location"

# 2. Another user can't delete it: 404
DELETE {{url}}
[BasicAuth]
test-user2@fragments-testing.com:test-password2

HTTP/1.1 404

# 3. No credentials: 401
DELETE {{url}}

HTTP/1.1 401

# 4. The owner deletes it: 204 with an empty body
DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 204
[Asserts]
bytes count == 0

# 5. The data and metadata are both gone
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 404

GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 404

# 6. Deleting it again: 404
DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 404
[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 404
