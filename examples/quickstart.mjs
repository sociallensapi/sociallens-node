// Quickstart. Run: SOCIALLENS_API_KEY=YOUR_API_KEY node examples/quickstart.mjs
import { SocialLens, APIError } from 'sociallens';

const client = new SocialLens(); // reads SOCIALLENS_API_KEY from the environment

try {
  const profile = await client.profile('instagram', 'nasa');
  if (!profile.exists) {
    console.log('That profile does not exist.');
  } else if (profile.private) {
    console.log('That profile is private.');
  } else {
    console.log(`@${profile.username}: ${profile.followers.toLocaleString('en-US')} followers (exact: ${profile.is_exact})`);
  }

  const page = await client.profilePosts('instagram', 'nasa', { limit: 5 });
  for (const post of page.posts ?? []) {
    console.log(post.published_at, post.likes, post.comments, post.url);
  }
} catch (error) {
  if (error instanceof APIError) {
    console.error(`The read was not delivered and not charged: [${error.status} ${error.code}] ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
