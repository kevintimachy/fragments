# 404 Test
# Requesting a route that doesn't exist should return a 404
GET http://localhost:8080/no-such-route

HTTP/1.1 404
[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 404
jsonpath "$.error.message" isString
