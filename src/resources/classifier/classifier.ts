// File generated from our OpenAPI spec by Stainless. See CONTRIBUTING.md for details.

import { APIResource } from '../../core/resource';
import * as JobsAPI from './jobs';
import { Jobs } from './jobs';

export class Classifier extends APIResource {
  jobs: JobsAPI.Jobs = new JobsAPI.Jobs(this._client);
}

Classifier.Jobs = Jobs;

export declare namespace Classifier {
  export { Jobs as Jobs };
}
