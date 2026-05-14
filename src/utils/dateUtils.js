export const calculateAge = (dateString) => {
  if (!dateString) return -1;
  const parts = dateString.split('/');
  if (parts.length !== 3) return -1;
  const dob = new Date(parts[2], parts[1] - 1, parts[0]);
  if (isNaN(dob.getTime())) return -1;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
};
