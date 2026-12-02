"""Signed Cloudinary upload. Credentials never leave the Django server."""
import os
import warnings
from urllib.parse import urlsplit
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from .rbac import CatalogPermission

MAX_BYTES = 5 * 1024 * 1024


class ImageUnavailable(APIException):
    status_code = 503
    default_detail = "Dịch vụ ảnh chưa được cấu hình hoặc tạm thời không hoạt động."


def validate_image(file):
    if not file or not 0 < file.size <= MAX_BYTES:
        raise ValidationError("Chọn ảnh JPEG, PNG hoặc WebP, tối đa 5 MB.")
    try:
        from PIL import Image
    except ImportError as exc:
        raise ImageUnavailable("Backend thiếu Pillow.") from exc
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(file) as img:
                if img.format not in {"JPEG", "PNG", "WEBP"} or img.width * img.height > 24_000_000:
                    raise ValueError("Invalid image format or size")
                img.verify()
    except Exception as exc:
        raise ValidationError("Ảnh không hợp lệ hoặc kích thước ảnh quá lớn.") from exc
    file.seek(0)


def upload_image(file):
    keys = [os.environ.get(key) for key in ("CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET")]
    if not all(keys):
        raise ImageUnavailable("Chưa cấu hình biến môi trường Cloudinary ở backend.")
    try:
        import cloudinary
        import cloudinary.uploader
        cloudinary.config(cloud_name=keys[0], api_key=keys[1], api_secret=keys[2], secure=True)
        result = cloudinary.uploader.upload(file, resource_type="image", folder="laptopstore", unique_filename=True, overwrite=False, timeout=25)
        url = result["secure_url"]
        parsed = urlsplit(url)
        if parsed.scheme != "https" or parsed.hostname != "res.cloudinary.com" or len(url) > 2000:
            raise ValueError("Unexpected image URL")
        return {"secure_url": url, "public_id": result["public_id"]}
    except Exception as exc:
        # Provider exceptions may include credentials. Do not echo or log raw provider errors.
        raise ImageUnavailable("Tải ảnh lên Cloudinary thất bại. Kiểm tra cấu hình và kết nối.") from exc


class ImageUploadView(APIView):
    permission_classes = [CatalogPermission]
    parser_classes = [MultiPartParser]

    def post(self, request):
        file = request.FILES.get("image")
        validate_image(file)
        return Response(upload_image(file), status=201)
