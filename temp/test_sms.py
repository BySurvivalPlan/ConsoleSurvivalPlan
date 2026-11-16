import requests

url = "https://app.mobile.net.sa/api/v1/send"

headers = {
    "Accept": "application/json",
    "Content-Type": "application/json",
    "Authorization": "Bearer q0L5Hl8TDbQYpZeyoKprmTNgEfRSa6Bb4O6erZFg98cdb73b",
}

data = {
    "number": "962786729637",
    "senderName": "SURVPLAN",
    "sendAtOption": "NOW",
    "messageBody": "Your verification code is 118124",
    "allow_duplicate": False,
}

response = requests.post(url, json=data, headers=headers)

print("Status code:", response.status_code)
print("Headers:", response.headers)
print("Body:", response.text)