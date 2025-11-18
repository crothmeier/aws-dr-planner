// Utility functions

export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatPercentage(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function getAWSRegionName(regionCode: string): string {
  const regionNames: { [key: string]: string } = {
    'us-east-1': 'US East (N. Virginia)',
    'us-east-2': 'US East (Ohio)',
    'us-west-1': 'US West (N. California)',
    'us-west-2': 'US West (Oregon)',
    'eu-west-1': 'Europe (Ireland)',
    'eu-central-1': 'Europe (Frankfurt)',
    'ap-southeast-1': 'Asia Pacific (Singapore)',
    'ap-northeast-1': 'Asia Pacific (Tokyo)',
    'ap-south-1': 'Asia Pacific (Mumbai)',
    'sa-east-1': 'South America (São Paulo)'
  };

  return regionNames[regionCode] || regionCode;
}

export function estimateTimeToImplement(taskCount: number): string {
  const daysEstimate = Math.ceil(taskCount / 3); // Assuming 3 tasks per day
  const weeksEstimate = Math.ceil(daysEstimate / 5);

  if (weeksEstimate > 4) {
    const months = Math.ceil(weeksEstimate / 4);
    return `${months} month${months > 1 ? 's' : ''}`;
  } else if (weeksEstimate > 1) {
    return `${weeksEstimate} weeks`;
  } else {
    return `${daysEstimate} days`;
  }
}
