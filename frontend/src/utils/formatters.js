export const formatDate = (dateString) => {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
};

export const formatDateShort = (dateString) => {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  }).format(date);
};

export const formatRelativeTime = (dateString) => {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  const now = new Date();
  const diffInMs = now - date;
  const diffInMins = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

  if (diffInMins < 1) return 'Just now';
  if (diffInMins < 60) return `${diffInMins}m ago`;
  if (diffInHours < 24) return `${diffInHours}h ago`;
  if (diffInDays < 7) return `${diffInDays}d ago`;
  return formatDateShort(dateString);
};

export const getStatusColor = (status) => {
  const statusMap = {
    open: 'badge-info',
    'in-progress': 'badge-warning',
    'in_progress': 'badge-warning',
    pending: 'badge-warning',
    resolved: 'badge-success',
    complete: 'badge-success',
    completed: 'badge-success',
    closed: 'badge-success',
    cancelled: 'badge-error',
    canceled: 'badge-error',
  };
  return statusMap[status?.toLowerCase()] || 'badge-info';
};

export const getPriorityColor = (priority) => {
  const priorityMap = {
    low: 'badge-info',
    medium: 'badge-warning',
    high: 'badge-error',
    urgent: 'badge-error',
  };
  return priorityMap[priority?.toLowerCase()] || 'badge-info';
};

export const capitalize = (str) => {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
};

export const truncate = (str, maxLength = 50) => {
  if (!str || str.length <= maxLength) return str;
  return str.substring(0, maxLength) + '...';
};
