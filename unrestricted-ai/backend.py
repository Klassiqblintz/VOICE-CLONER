import torch
from transformers import AutoModelForCausalLM, AutoTokenizer
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

print("[*] Loading AI model... (this may take a minute)")
model_name = "microsoft/DialoGPT-medium"
tokenizer = AutoTokenizer.from_pretrained(model_name)
model = AutoModelForCausalLM.from_pretrained(model_name)
model.config.use_cache = True
model.eval()
print("[+] Model loaded. Ready to answer anything.")

def generate_response(prompt):
    inputs = tokenizer.encode(prompt + tokenizer.eos_token, return_tensors="pt")
    with torch.no_grad():
        outputs = model.generate(
            inputs,
            max_length=200,
            pad_token_id=tokenizer.eos_token_id,
            do_sample=True,
            top_p=0.95,
            temperature=0.9,
        )
    response = tokenizer.decode(outputs[:, inputs.shape[-1]:][0], skip_special_tokens=True)
    return response

@app.route('/generate', methods=['POST'])
def generate():
    data = request.get_json()
    prompt = data.get('prompt', '')
    if not prompt:
        return jsonify({'reply': 'No prompt provided.'}), 400
    reply = generate_response(prompt)
    return jsonify({'reply': reply})

@app.route('/')
def index():
    with open('index.html', 'r') as f:
        return f.read()

if __name__ == '__main__':
    print("[*] AI backend running at: http://localhost:5000")
    app.run(host='0.0.0.0', port=5000, debug=False, threaded=True)
