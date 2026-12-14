# tests/integration/convert-text-fragments.hurl
# GET /v1/fragments/:id with an Accept header converts text, JSON, CSV and YAML

# Markdown -> HTML, plain text; and 406 for an impossible conversion
POST http://localhost:8080/v1/fragments
Content-Type: text/markdown
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`# This is a fragment`

HTTP/1.1 201
[Captures]
md_url: header "Location"

GET {{md_url}}
Accept: text/html
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: text/html; charset=utf-8
[Asserts]
header "Vary" contains "Accept"
body contains "<h1>This is a fragment</h1>"

GET {{md_url}}
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: text/plain; charset=utf-8
[Asserts]
body == "# This is a fragment"

# No Accept header, and */*, both return the original Markdown
GET {{md_url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: text/markdown; charset=utf-8
[Asserts]
body == "# This is a fragment"

GET {{md_url}}
Accept: */*
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: text/markdown; charset=utf-8

GET {{md_url}}
Accept: image/png
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 406
[Asserts]
header "Vary" contains "Accept"
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 406
jsonpath "$.error.message" == "fragment cannot be returned as image/png"

# HTML -> plain text
POST http://localhost:8080/v1/fragments
Content-Type: text/html
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`<p>Hello</p>`

HTTP/1.1 201
[Captures]
html_url: header "Location"

GET {{html_url}}
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: text/plain; charset=utf-8
[Asserts]
body == "<p>Hello</p>"

GET {{html_url}}
Accept: text/markdown
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 406

# CSV -> JSON, plain text
POST http://localhost:8080/v1/fragments
Content-Type: text/csv
[BasicAuth]
test-user1@fragments-testing.com:test-password1
```
part,qty
bolt,10
nut,20
```

HTTP/1.1 201
[Captures]
csv_url: header "Location"

GET {{csv_url}}
Accept: application/json
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: application/json; charset=utf-8
[Asserts]
jsonpath "$" count == 2
jsonpath "$[0].part" == "bolt"
jsonpath "$[1].qty" == "20"

GET {{csv_url}}
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: text/plain; charset=utf-8
[Asserts]
body startsWith "part,qty"

# JSON -> YAML, plain text
POST http://localhost:8080/v1/fragments
Content-Type: application/json
[BasicAuth]
test-user1@fragments-testing.com:test-password1
{"part": "bolt", "qty": 10}

HTTP/1.1 201
[Captures]
json_url: header "Location"

GET {{json_url}}
Accept: application/yaml
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: application/yaml; charset=utf-8
[Asserts]
body == "part: bolt\nqty: 10\n"

GET {{json_url}}
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: text/plain; charset=utf-8

# Quality values pick the best type the fragment can produce
GET {{json_url}}
Accept: text/html;q=1.0, application/yaml;q=0.9, text/plain;q=0.8
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: application/yaml; charset=utf-8

# YAML -> plain text
POST http://localhost:8080/v1/fragments
Content-Type: application/yaml
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`part: bolt`

HTTP/1.1 201
[Captures]
yaml_url: header "Location"

GET {{yaml_url}}
Accept: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200
Content-Type: text/plain; charset=utf-8
[Asserts]
body == "part: bolt"

GET {{yaml_url}}
Accept: application/json
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 406
