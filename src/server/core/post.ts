import { reddit } from '@devvit/web/server';

export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: 'No One Gets Out — she is still calling. Will you answer?',
  });
};
