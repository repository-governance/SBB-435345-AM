function hasReleaseApproval(reviews, { author, headSha, trustedBotLogin }) {
  const latestByReviewer = new Map();
  for (const review of reviews) {
    const login = review.user?.login;
    if (!login || login === author || !review.submitted_at) continue;
    if (review.user?.type === 'Bot' && login !== trustedBotLogin) continue;
    const current = latestByReviewer.get(login);
    if (!current || Date.parse(review.submitted_at) > Date.parse(current.submitted_at)) {
      latestByReviewer.set(login, review);
    }
  }

  const latest = [...latestByReviewer.values()];
  const approved = latest.some((review) => review.state === 'APPROVED' && review.commit_id === headSha);
  const changesRequested = latest.some((review) =>
    review.state === 'CHANGES_REQUESTED' && review.commit_id === headSha);
  return approved && !changesRequested;
}

module.exports = { hasReleaseApproval };
