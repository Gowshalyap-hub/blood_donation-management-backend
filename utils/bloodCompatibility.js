const compatibleDonorsByRecipient = {
  "O-": ["O-"],
  "O+": ["O-", "O+"],
  "A-": ["O-", "A-"],
  "A+": ["O-", "O+", "A-", "A+"],
  "B-": ["O-", "B-"],
  "B+": ["O-", "O+", "B-", "B+"],
  "AB-": ["O-", "A-", "B-", "AB-"],
  "AB+": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
};

export function getCompatibleDonorGroups(recipientGroup) {
  return compatibleDonorsByRecipient[recipientGroup] || [];
}

export function canDonateRedCells(donorGroup, recipientGroup) {
  return getCompatibleDonorGroups(recipientGroup).includes(donorGroup);
}
