# tests/integration/image-fragments.hurl
# POST, GET, convert, and PUT image fragments (converted with sharp)

# 1. POST a PNG image
POST http://localhost:8080/v1/fragments
Content-Type: image/png
[BasicAuth]
test-user1@fragments-testing.com:test-password1
file,files/red.png;

HTTP/1.1 201
[Asserts]
jsonpath "$.fragment.type" == "image/png"
jsonpath "$.fragment.size" == 103
[Captures]
png_url: header "Location"

# 2. GET it back unchanged (PNG signature 89 50 4E 47)
GET {{png_url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/png
[Asserts]
bytes startsWith hex,89504E47;
bytes count == 103

# 3. Convert PNG -> JPEG (FF D8 FF)
GET {{png_url}}
Accept: image/jpeg
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/jpeg
[Asserts]
header "Vary" contains "Accept"
bytes startsWith hex,FFD8FF;

# 4. Convert PNG -> WebP ("RIFF" .... "WEBP")
GET {{png_url}}
Accept: image/webp
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/webp
[Asserts]
bytes startsWith hex,52494646;

# 5. Convert PNG -> GIF ("GIF8")
GET {{png_url}}
Accept: image/gif
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/gif
[Asserts]
bytes startsWith hex,47494638;

# 6. Convert PNG -> AVIF ("ftypavif" after the 4-byte box size)
GET {{png_url}}
Accept: image/avif
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/avif
[Asserts]
bytes contains hex,66747970;

# 7. The stored fragment is unchanged by conversions
GET {{png_url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.type" == "image/png"
jsonpath "$.fragment.size" == 103

# 8. Images can't be returned as text: 406
GET {{png_url}}
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 406

# 9. POST a JPEG and convert it to PNG
POST http://localhost:8080/v1/fragments
Content-Type: image/jpeg
[BasicAuth]
test-user1@fragments-testing.com:test-password1
file,files/blue.jpg;

HTTP/1.1 201
[Captures]
jpg_url: header "Location"

GET {{jpg_url}}
Accept: image/png
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: image/png
[Asserts]
bytes startsWith hex,89504E47;

# 10. PUT a new image with the same type
PUT {{png_url}}
Content-Type: image/png
[BasicAuth]
test-user1@fragments-testing.com:test-password1
file,files/red.png;

HTTP/1.1 200
[Asserts]
jsonpath "$.fragment.size" == 103

# 11. PUT a JPEG over a PNG fragment: the type can't change, 400
PUT {{png_url}}
Content-Type: image/jpeg
[BasicAuth]
test-user1@fragments-testing.com:test-password1
file,files/blue.jpg;

HTTP/1.1 400
