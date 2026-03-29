"""
Minimal shim for pkg_resources used by rest_framework_simplejwt.
This avoids dependency on setuptools' pkg_resources on environments where
it is missing (e.g. Python 3.13+).
"""
from importlib import metadata


class DistributionNotFound(Exception):
    """Raised when a distribution cannot be found."""


def get_distribution(dist_name: str):
    try:
        version = metadata.version(dist_name)
    except metadata.PackageNotFoundError as exc:
        raise DistributionNotFound(dist_name) from exc

    class _Dist:
        def __init__(self, version_str):
            self.version = version_str

    return _Dist(version)

