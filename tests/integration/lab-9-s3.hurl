# tests/integration/lab-9-s3.hurl
# Create, read, and delete a fragment whose data is stored in S3

# 1. POST a new text fragment as an authorized user
POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`Hello S3!`

# We expect a 201, and capture the Location URL into a variable named `url`
HTTP/1.1 201
[Captures]
url: header "Location"

# 2. GET the fragment we just created
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

# It should be our text/plain fragment, with the same data we sent
HTTP/1.1 200
[Asserts]
header "Content-Type" startsWith "text/plain"
body == "Hello S3!"

# 3. DELETE the fragment
DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

# 4. Try to GET the fragment again, now that it's been deleted
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

# It should be gone
HTTP/1.1 404
