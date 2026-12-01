import {start} from 'workflow/api';import {HookConflictError} from 'workflow/errors';import {blogNewsletterDelivery} from './newsletter-workflow';
export async function dispatchNewsletter(){try{await start(blogNewsletterDelivery,[],{experimental_hook:{token:'mentora-blog-newsletter'}});}catch(e){if(!HookConflictError.is(e))throw e;}}
