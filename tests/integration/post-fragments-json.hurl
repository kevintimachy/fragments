# tests/integration/post-fragments-json.hurl
# Posting a JSON fragment should work, and a GET should return the same JSON
POST http://localhost:8080/v1/fragments
Content-Type: application/json
[BasicAuth]
test-user1@fragments-testing.com:test-password1
{
  "service": "fragments",
  "count": 3
}

# 1. The fragment is created as JSON
HTTP/1.1 201
[Asserts]
header "Location" matches "^http:\/\/localhost:8080\/v1\/fragments\/[A-Za-z0-9_-]+$"
jsonpath "$.status" == "ok"
jsonpath "$.fragment.type" == "application/json"
jsonpath "$.fragment.size" isInteger
[Captures]
url: header "Location"

# 2. GET the fragment back, and confirm we get the same JSON data
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: application/json; charset=utf-8
[Asserts]
jsonpath "$.service" == "fragments"
jsonpath "$.count" == 3
