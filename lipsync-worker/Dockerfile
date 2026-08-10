FROM python:3.9-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends \
        ffmpeg git wget ca-certificates libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Wav2Lip (MIT) pinned for reproducibility
RUN git clone --depth 1 https://github.com/Rudrabha/Wav2Lip.git /wav2lip \
    && cd /wav2lip \
    && git checkout bac9a81e63ecc153202353372e5724b83d9e6322

# Weights: wav2lip_gan.pth + s3fd face detector (mirrors on Hugging Face)
RUN wget -q https://huggingface.co/tensorbanana/wav2lip/resolve/main/wav2lip_gan.pth \
        -O /wav2lip/checkpoints/wav2lip_gan.pth \
    && wget -q https://huggingface.co/rippertnt/wav2lip/resolve/main/s3fd.pth \
        -O /wav2lip/face_detection/detection/sfd/s3fd.pth

# CPU-only torch to keep the image small
RUN pip install --no-cache-dir torch==2.0.1+cpu torchvision==0.15.2+cpu \
        -f https://download.pytorch.org/whl/torch_stable.html

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

WORKDIR /app
COPY app.py /app/app.py

EXPOSE 7860
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "7860"]
