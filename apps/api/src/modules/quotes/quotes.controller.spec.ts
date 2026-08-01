import { BadRequestException } from '@nestjs/common';
import type {
  CompareQuotesRequest,
  CompareQuotesResponse,
} from '@ridemitra/contracts';
import type { ConsentService } from '../consents/consent.service';

import type { QuoteAggregationService } from './quote-aggregation.service';
import type { QuoteValidationService } from './quote-validation.service';
import { QuotesController } from './quotes.controller';

const request: CompareQuotesRequest = {
  searchRequestId: '9ef7f3bc-a155-4f17-a978-69778d280330',
  routeSnapshotId: '22b4bb1d-3c99-4728-92c1-91515241f4e9',
  pickup: {
    placeId: 'pickup',
    latitude: 18.9398,
    longitude: 72.8355,
    displayAddress: 'Pickup',
  },
  destination: {
    placeId: 'destination',
    latitude: 19.0596,
    longitude: 72.8295,
    displayAddress: 'Destination',
  },
  mode: 'CAR',
};

describe('QuotesController consent boundary', () => {
  const validation = {} as QuoteValidationService;

  it('requires both core quote and precise-location scopes', async () => {
    const aggregation = {
      compare: jest.fn(),
    } as unknown as QuoteAggregationService;
    const consents = {
      hasActiveScope: jest
        .fn()
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false),
    } as unknown as ConsentService;
    const controller = new QuotesController(
      aggregation,
      validation,
      consents,
    );

    await expect(
      controller.compare(
        { sub: 'user-id', sid: 'session', did: 'device', typ: 'access' },
        request,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(aggregation.compare).not.toHaveBeenCalled();
  });

  it('delegates after exact consent checks succeed', async () => {
    const response = { quotes: [] } as unknown as CompareQuotesResponse;
    const aggregation = {
      compare: jest.fn().mockResolvedValue(response),
    } as unknown as QuoteAggregationService;
    const consents = {
      hasActiveScope: jest.fn().mockResolvedValue(true),
    } as unknown as ConsentService;
    const controller = new QuotesController(
      aggregation,
      validation,
      consents,
    );

    await expect(
      controller.compare(
        { sub: 'user-id', sid: 'session', did: 'device', typ: 'access' },
        request,
      ),
    ).resolves.toBe(response);
    expect(aggregation.compare).toHaveBeenCalledWith('user-id', request);
  });
});
