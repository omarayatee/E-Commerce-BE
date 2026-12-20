import mongoose, {
  AnyKeys,
  CreateOptions,
  DeleteResult,
  FlattenMaps,
  HydratedDocument,
  Model,
  MongooseUpdateQueryOptions,
  PopulateOptions,
  ProjectionType,
  Query,
  QueryFilter,
  QueryOptions,
  UpdateQuery,
  UpdateWithAggregationPipeline,
  UpdateWriteOpResult,
} from 'mongoose';
import { IPaginate } from '../interface/paginate.interface.js';
import { Injectable } from '@nestjs/common';

type IdType = string | mongoose.Types.ObjectId;

type RepositoryPopulate =
  string | string[] | PopulateOptions | PopulateOptions[];

type RepositoryQueryOptions<TRawDocType> = Omit<
  QueryOptions<TRawDocType>,
  'populate'
> & {
  populate?: RepositoryPopulate;
};

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 100;

@Injectable()
export abstract class DatabaseRepository<TRawDocType> {
  constructor(protected model: Model<TRawDocType>) {}

  // POPULATE HELPER

  private applyPopulate(
    query: Query<any, any>,
    populate: RepositoryPopulate,
  ): void {
    if (typeof populate === 'string') {
      query.populate([populate]);
    } else if (Array.isArray(populate)) {
      query.populate(populate as (string | PopulateOptions)[]);
    } else {
      query.populate(populate);
    }
  }

  // CREATE

  async create({
    data,
    options,
  }: {
    data: AnyKeys<TRawDocType>;
    options?: CreateOptions;
  }): Promise<HydratedDocument<TRawDocType>>;

  async create({
    data,
    options,
  }: {
    data: AnyKeys<TRawDocType>[];
    options?: CreateOptions;
  }): Promise<HydratedDocument<TRawDocType>[]>;

  async create({
    data,
    options,
  }: {
    data: AnyKeys<TRawDocType> | AnyKeys<TRawDocType>[];
    options?: CreateOptions;
  }): Promise<HydratedDocument<TRawDocType> | HydratedDocument<TRawDocType>[]> {
    return await this.model.create(data as any, options);
  }

  async createOne({
    data,
    options = {},
  }: {
    data: AnyKeys<TRawDocType>;
    options?: CreateOptions;
  }): Promise<HydratedDocument<TRawDocType>> {
    const [doc] = await this.model.create([data as any], options);
    return doc;
  }

  // FIND ONE

  async findOne({
    filter,
    projection,
    options,
  }: {
    filter?: QueryFilter<TRawDocType>;
    projection?: ProjectionType<TRawDocType>;
    options?: RepositoryQueryOptions<TRawDocType> & { lean?: false };
  }): Promise<HydratedDocument<TRawDocType> | null>;

  async findOne({
    filter,
    projection,
    options,
  }: {
    filter?: QueryFilter<TRawDocType>;
    projection?: ProjectionType<TRawDocType>;
    options?: RepositoryQueryOptions<TRawDocType> & { lean: true };
  }): Promise<FlattenMaps<TRawDocType> | null>;

  async findOne({
    filter = {},
    projection,
    options,
  }: {
    filter?: QueryFilter<TRawDocType>;
    projection?: ProjectionType<TRawDocType>;
    options?: RepositoryQueryOptions<TRawDocType>;
  }): Promise<HydratedDocument<TRawDocType> | FlattenMaps<TRawDocType> | null> {
    const query = this.model.findOne(filter, projection);

    if (options?.populate) {
      this.applyPopulate(query, options.populate);
    }

    if (options?.lean) {
      query.lean();
    }

    return await query.exec();
  }

  // FIND BY ID

  async findById({
    id,
    projection,
    options,
  }: {
    id: IdType;
    projection?: ProjectionType<TRawDocType>;
    options?: RepositoryQueryOptions<TRawDocType> & { lean?: false };
  }): Promise<HydratedDocument<TRawDocType> | null>;

  async findById({
    id,
    projection,
    options,
  }: {
    id: IdType;
    projection?: ProjectionType<TRawDocType>;
    options?: RepositoryQueryOptions<TRawDocType> & { lean: true };
  }): Promise<FlattenMaps<TRawDocType> | null>;

  async findById({
    id,
    projection,
    options,
  }: {
    id: IdType;
    projection?: ProjectionType<TRawDocType>;
    options?: RepositoryQueryOptions<TRawDocType>;
  }): Promise<HydratedDocument<TRawDocType> | FlattenMaps<TRawDocType> | null> {
    const query = this.model.findById(id, projection);

    if (options?.populate) {
      this.applyPopulate(query, options.populate);
    }

    if (options?.lean) {
      query.lean();
    }

    return await query.exec();
  }

  // FIND

  async find({
    filter,
    projection,
    options,
  }: {
    filter?: QueryFilter<TRawDocType>;
    projection?: ProjectionType<TRawDocType>;
    options?: RepositoryQueryOptions<TRawDocType> & { lean?: false };
  }): Promise<HydratedDocument<TRawDocType>[]>;

  async find({
    filter,
    projection,
    options,
  }: {
    filter?: QueryFilter<TRawDocType>;
    projection?: ProjectionType<TRawDocType>;
    options: RepositoryQueryOptions<TRawDocType> & { lean: true };
  }): Promise<FlattenMaps<TRawDocType>[]>;

  async find({
    filter = {},
    projection,
    options = {},
  }: {
    filter?: QueryFilter<TRawDocType>;
    projection?: ProjectionType<TRawDocType>;
    options?: RepositoryQueryOptions<TRawDocType>;
  }): Promise<HydratedDocument<TRawDocType>[] | FlattenMaps<TRawDocType>[]> {
    const query = this.model.find(filter, projection);

    if (options.select) {
      query.select(options.select);
    }

    if (options.sort) {
      query.sort(options.sort);
    }

    if (options.populate) {
      this.applyPopulate(query, options.populate);
    }

    if (options.skip !== undefined) {
      query.skip(options.skip);
    }

    if (options.limit !== undefined) {
      query.limit(options.limit);
    }

    if (options.lean) {
      query.lean();
    }

    return await query.exec();
  }

  // COUNT DOCUMENTS

  async countDocuments({
    filter = {},
  }: {
    filter?: QueryFilter<TRawDocType>;
  } = {}): Promise<number> {
    return await this.model.countDocuments(filter).exec();
  }

  // PAGINATION

  async paginate({
    filter = {},
    projection,
    options = {},
    page = DEFAULT_PAGE,
    limit = DEFAULT_LIMIT,
  }: {
    filter?: QueryFilter<TRawDocType>;
    projection?: ProjectionType<TRawDocType>;
    options?: RepositoryQueryOptions<TRawDocType> & { lean?: false };
    page?: number;
    limit?: number;
  }): Promise<IPaginate<HydratedDocument<TRawDocType>>> {
    const parsedPage = Number(page);
    const parsedLimit = Number(limit);

    page = Number.isFinite(parsedPage)
      ? Math.max(Math.trunc(parsedPage), DEFAULT_PAGE)
      : DEFAULT_PAGE;

    limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(Math.trunc(parsedLimit), 1), MAX_LIMIT)
      : DEFAULT_LIMIT;

    const skip = (page - 1) * limit;

    const [count, docs] = await Promise.all([
      this.countDocuments({ filter }),
      this.find({
        filter,
        projection,
        options: {
          ...options,
          skip,
          limit,
        },
      }),
    ]);

    return {
      count,
      limit,
      page,
      totalPages: Math.ceil(count / limit),
      docs,
    };
  }

  // UPDATE ONE

  async updateOne({
    filter,
    update,
    options,
  }: {
    filter: QueryFilter<TRawDocType>;
    update: UpdateQuery<TRawDocType> | UpdateWithAggregationPipeline;
    options?: MongooseUpdateQueryOptions<TRawDocType>;
  }): Promise<UpdateWriteOpResult> {
    return await this.model.updateOne(filter, update, options);
  }

  // UPDATE MANY

  async updateMany({
    filter,
    update,
    options,
  }: {
    filter: QueryFilter<TRawDocType>;
    update: UpdateQuery<TRawDocType> | UpdateWithAggregationPipeline;
    options?: MongooseUpdateQueryOptions<TRawDocType>;
  }): Promise<UpdateWriteOpResult> {
    return await this.model.updateMany(filter, update, options);
  }

  // FIND ONE AND UPDATE

  async findOneAndUpdate({
    filter = {},
    update,
    options,
  }: {
    filter?: QueryFilter<TRawDocType>;
    update: UpdateQuery<TRawDocType>;
    options?: QueryOptions<TRawDocType>;
  }): Promise<HydratedDocument<TRawDocType> | null> {
    return await this.model.findOneAndUpdate(filter, update, {
      ...options,
      returnDocument: 'after',
    });
  }

  // FIND BY ID AND UPDATE

  async findByIdAndUpdate({
    id,
    update,
    options,
  }: {
    id: IdType;
    update: UpdateQuery<TRawDocType>;
    options?: QueryOptions<TRawDocType>;
  }): Promise<HydratedDocument<TRawDocType> | null> {
    return await this.model.findByIdAndUpdate(id, update, {
      ...options,
      returnDocument: 'after',
    });
  }

  // DELETE ONE

  async deleteOne({
    filter,
  }: {
    filter: QueryFilter<TRawDocType>;
  }): Promise<DeleteResult> {
    return await this.model.deleteOne(filter);
  }

  // DELETE MANY

  async deleteMany({
    filter,
  }: {
    filter: QueryFilter<TRawDocType>;
  }): Promise<DeleteResult> {
    return await this.model.deleteMany(filter);
  }

  // FIND ONE AND DELETE

  async findOneAndDelete({
    filter,
  }: {
    filter: QueryFilter<TRawDocType>;
  }): Promise<HydratedDocument<TRawDocType> | null> {
    return await this.model.findOneAndDelete(filter);
  }

  // FIND BY ID AND DELETE

  async findByIdAndDelete({
    id,
  }: {
    id: IdType;
  }): Promise<HydratedDocument<TRawDocType> | null> {
    return await this.model.findByIdAndDelete(id);
  }

  // INSERT MANY

  async insertMany(data: AnyKeys<TRawDocType>[]) {
    return await this.model.insertMany(data);
  }

  // SOFT DELETE ONE

  async softDeleteOne({
    filter,
  }: {
    filter: QueryFilter<TRawDocType>;
  }): Promise<UpdateWriteOpResult> {
    if (Object.keys(filter).length === 0) {
      throw new Error('Soft delete requires a non-empty filter');
    }

    return await this.model.updateOne(
      {
        $and: [filter, { deletedAt: null }],
      } as QueryFilter<TRawDocType>,
      {
        $set: { deletedAt: new Date() },
      } as UpdateQuery<TRawDocType>,
    );
  }

  // SOFT DELETE MANY

  async softDeleteMany({
    filter,
  }: {
    filter: QueryFilter<TRawDocType>;
  }): Promise<UpdateWriteOpResult> {
    if (Object.keys(filter).length === 0) {
      throw new Error('Soft delete requires a non-empty filter');
    }

    return await this.model.updateMany(
      {
        $and: [filter, { deletedAt: null }],
      } as QueryFilter<TRawDocType>,
      {
        $set: { deletedAt: new Date() },
      } as UpdateQuery<TRawDocType>,
    );
  }
}