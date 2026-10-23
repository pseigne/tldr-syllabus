import hashlib
import hmac
import json
import os
import tempfile
import threading
from datetime import datetime, timedelta, timezone

import pymupdf
from flask import Flask, jsonify, request
from flask_cors import CORS
from openai import APIError, APITimeoutError
from werkzeug.exceptions import RequestEntityTooLarge
from werkzeug.middleware.proxy_fix import ProxyFix
from ai import AnalysisError, chat
from quotas import QuotaUnavailable, reserve
from validate import finalize

app = Flask(__name__)
MAX_MB = 10
MAX_PAGES = 30
DAILY_LIMIT = 3
app.config['MAX_CONTENT_LENGTH'] = MAX_MB * 1024 * 1024 + 65536
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1)
CORS(app, origins=os.getenv('ALLOWED_ORIGINS', 'https://pierceseigne.com').split(','))
processing = threading.BoundedSemaphore(1)


def configured():
    return all(os.getenv(key) for key in ('MISTRAL_API_KEY', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'RATE_LIMIT_SALT'))


def fail(code, message, status, **extra):
    return jsonify(error=message, code=code, message=message, **extra), status


def quota_reset_at():
    now = datetime.now(timezone.utc)
    tomorrow = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    return tomorrow.isoformat()


@app.get('/health')
def health():
    return jsonify(status='ok', uploads_enabled=configured(), max_mb=MAX_MB, max_pages=MAX_PAGES, daily_limit=DAILY_LIMIT)


@app.errorhandler(RequestEntityTooLarge)
def too_large(_error):
    return fail('too_large', 'That PDF is over 10 MB.', 413)


@app.post('/upload')
def upload():
    if not configured():
        return fail('uploads_paused', 'Uploads are paused right now. New syllabi can\'t be read, but the demo courses work fully.', 503)
    file = request.files.get('file')
    if not file or not file.filename or not file.filename.lower().endswith('.pdf'):
        return fail('not_pdf', 'That\'s not a PDF.', 400)
    with tempfile.TemporaryDirectory(prefix='syllabus-') as folder:
        path = os.path.join(folder, 'syllabus.pdf')
        file.save(path)
        if os.path.getsize(path) > MAX_MB * 1024 * 1024:
            return too_large(None)
        try:
            with pymupdf.open(path) as document:
                if document.needs_pass:
                    return fail('not_pdf', 'Choose an unlocked PDF.', 400)
                if not document.is_pdf:
                    return fail('not_pdf', 'That\'s not a PDF.', 400)
                if document.page_count > MAX_PAGES:
                    return fail('too_long', 'That PDF is too long to read.', 400)
                if document.page_count < 1:
                    return fail('not_pdf', 'This file could not be read as a PDF.', 400)
        except (RuntimeError, ValueError):
            return fail('not_pdf', 'This file could not be read as a PDF.', 400)
        if not processing.acquire(blocking=False):
            response, status = fail('busy', 'The analyzer is busy. Try again in a moment.', 429)
            return response, status, {'Retry-After': '30'}
        try:
            visitor = hmac.new(os.environ['RATE_LIMIT_SALT'].encode(), (request.remote_addr or 'unknown').encode(), hashlib.sha256).hexdigest()
            day = datetime.now(timezone.utc).strftime('%Y-%m-%d')
            if not reserve(day, visitor):
                return fail('quota', 'You\'ve read 3 syllabi today.', 429, reset_at=quota_reset_at())
            return jsonify(finalize(json.loads(chat(path))))
        except QuotaUnavailable:
            return fail('internal', 'Something went wrong on our side.', 503)
        except APITimeoutError:
            return fail('timeout', 'That took too long.', 504)
        except APIError:
            app.logger.warning('AI provider request failed')
            return fail('internal', 'Something went wrong on our side.', 503)
        except AnalysisError as error:
            return fail(error.code, str(error), 400)
        except ValueError:
            return fail('not_syllabus', 'This doesn\'t look like a syllabus.', 400)
        except Exception:
            app.logger.exception('Syllabus processing failed')
            return fail('internal', 'Something went wrong on our side.', 500)
        finally:
            processing.release()


if __name__ == '__main__':
    app.run(port=5001)
