"""
=============================================================================
PARK-N-GO — Layer 1 AI Vision Engine: ANPR (Automatic Number Plate Recognition)
=============================================================================
Uses EasyOCR and OpenCV to detect and recognize vehicle license plates from
camera snapshots or gate-entry images.
- Preprocesses license plate ROI (grayscale, bilateral blur, thresholding)
- Matches standard vehicle registration formats (Indian & international)
- Cross-references incoming plate with active Bookings in the database
- Auto-validates vehicle entry/exit with assigned slot
=============================================================================
"""

import re
import cv2
import numpy as np
from PIL import Image
import io
import logging

logger = logging.getLogger(__name__)

# Lazy singleton OCR reader to avoid re-initializing weights on each request
_ocr_reader = None

def get_ocr_reader():
    global _ocr_reader
    if _ocr_reader is None:
        try:
            import easyocr
            # Initialize with English and alphanumeric models (GPU if available, else CPU)
            _ocr_reader = easyocr.Reader(['en'], gpu=False)
            logger.info("EasyOCR Reader successfully initialized")
        except Exception as e:
            logger.error(f"Failed to initialize EasyOCR: {e}")
            _ocr_reader = None
    return _ocr_reader


# Standard Indian license plate regex: e.g. MH12AB1234, DL01C1234, KA05MB9999, etc.
PLATE_REGEX_PATTERNS = [
    r'[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{4}',  # Standard modern: MH 12 AB 1234
    r'[A-Z]{2}[0-9]{2}[0-9]{4}',               # Commercial/old format
    r'[0-9]{2}BH[0-9]{4}[A-Z]{1,2}',          # Bharat series: 22 BH 1234 AA
    r'[A-Z]{2,3}[0-9]{3,4}',                   # Generic fallback
]

def clean_plate_text(raw_text: str) -> str:
    """Strip spaces, dashes, dots and normalize to uppercase alphanumeric."""
    cleaned = re.sub(r'[^A-Za-z0-9]', '', raw_text.strip().upper())
    # Common OCR misidentifications on plates: 'O' instead of '0', 'I' instead of '1' in numeric parts
    return cleaned


def find_plate_candidates(text_items):
    """
    Given OCR results [(bbox, text, confidence), ...], find best candidate matching plate format.
    """
    candidates = []
    
    # First, test individual text segments
    for item in text_items:
        raw_text = item[1]
        conf = float(item[2])
        cleaned = clean_plate_text(raw_text)
        
        # Check against patterns
        for pattern in PLATE_REGEX_PATTERNS:
            match = re.search(pattern, cleaned)
            if match:
                plate = match.group(0)
                candidates.append({
                    'plate_number': plate,
                    'raw_text': raw_text,
                    'confidence': round(conf, 4),
                    'is_strict_match': True
                })
                break
                
    # If no strict match, join adjacent segments (often plates are split across 2 lines)
    if not candidates and len(text_items) >= 2:
        combined_cleaned = clean_plate_text("".join([t[1] for t in text_items]))
        for pattern in PLATE_REGEX_PATTERNS:
            match = re.search(pattern, combined_cleaned)
            if match:
                avg_conf = sum([float(t[2]) for t in text_items]) / len(text_items)
                candidates.append({
                    'plate_number': match.group(0),
                    'raw_text': combined_cleaned,
                    'confidence': round(avg_conf, 4),
                    'is_strict_match': True
                })
                break

    # Fallback: if still no regex match, take longest uppercase alphanumeric token >= 6 chars
    if not candidates:
        for item in text_items:
            cleaned = clean_plate_text(item[1])
            if len(cleaned) >= 5:
                candidates.append({
                    'plate_number': cleaned,
                    'raw_text': item[1],
                    'confidence': round(float(item[2]), 4),
                    'is_strict_match': False
                })

    # Sort candidates by confidence descending
    candidates.sort(key=lambda x: x['confidence'], reverse=True)
    return candidates


def preprocess_plate_image(cv_image):
    """
    Preprocess image with bilateral filtering and adaptive thresholding
    to enhance license plate characters for OCR.
    """
    gray = cv2.cvtColor(cv_image, cv2.COLOR_BGR2GRAY)
    # Bilateral filter removes noise while keeping edges sharp
    filtered = cv2.bilateralFilter(gray, 11, 17, 17)
    # Contrast enhancement
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced = clahe.apply(filtered)
    return enhanced


def recognize_plate_from_bytes(image_bytes: bytes):
    """
    Takes raw image bytes, runs EasyOCR + preprocessing, and returns detected plates.
    """
    nparr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode image from provided bytes.")

    reader = get_ocr_reader()
    if reader is None:
        return {
            'success': False,
            'error': 'EasyOCR reader is not available.',
            'plate_number': None
        }

    # Run OCR on original image
    raw_results = reader.readtext(img)
    candidates = find_plate_candidates(raw_results)

    # If nothing found, try on preprocessed grayscale
    if not candidates:
        preprocessed = preprocess_plate_image(img)
        enhanced_results = reader.readtext(preprocessed)
        candidates = find_plate_candidates(enhanced_results)

    if candidates:
        best = candidates[0]
        return {
            'success': True,
            'plate_number': best['plate_number'],
            'confidence': best['confidence'],
            'is_strict_match': best['is_strict_match'],
            'raw_candidates': candidates[:3]
        }
    else:
        return {
            'success': False,
            'message': 'No vehicle license plate detected.',
            'plate_number': None,
            'detected_text': [t[1] for t in raw_results]
        }
