import { schema } from '@ioc:Adonis/Core/Validator';
import Utils from 'App/Utils/Utils';
import { OfferBannerTypeEnum } from 'Contracts/enums/Banner';
import { CustomerScreenEnum } from 'Contracts/enums/Customer';
import {
  ComponentTypeEnum,
  ComponentDataIdEnum,
  UserCategoryEnum,
  RewardsUserCategoryEnum,
  SubComponentTypeEnum,
  AppThemeEnum,
} from 'Contracts/enums/ScreenView';

export default class ScreenViewCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    userCategory: schema.enum([...Object.values(UserCategoryEnum), ...Object.values(RewardsUserCategoryEnum)]),
    screen: schema.enum(Object.values(CustomerScreenEnum)),
    theme: schema.enum(Object.values(AppThemeEnum)),
    componentDetails: schema.object().members({
      data: schema.array().members(
        schema.object().members({
          componentType: schema.enum(Object.values(ComponentTypeEnum)),
          isBureauBasedComponent: schema.boolean.optional(),
          dynamicBannerType: schema.enum.optional(Object.values(OfferBannerTypeEnum)),
          order: schema.number(),
          data: schema.object.optional().members({
            title: schema.string.optional(),
            tag: schema.string.optional(),
            heading: schema.string.optional(),
            titleHighlightedWords: schema.array.optional().members(
              schema.object().members({
                text: schema.string.optional(),
                color: schema.string.optional(),
              }),
            ),
            subTitle: schema.string.optional(),
            action: schema.object.optional().members({
              target: schema.string.optional(),
              targetUrl: schema.string.optional(),
              headerIcon: schema.string.optional(),
              header: schema.string.optional(),
              description: schema.string.optional(),
              subHeader: schema.string.optional(),
              points: schema.array.optional().members(schema.string.optional()),
              title: schema.string.optional(),
              titleIcon: schema.string.optional(),
              screen: schema.enum.optional(Object.values(CustomerScreenEnum)),
              mode: schema.string.optional(),
              event: schema.object.optional().anyMembers(),
            }),
            properties: schema.object.optional().members({
              bgColor: schema.string.optional(),
              bgGradiant: schema.string.optional(),
              onScrollBgColor: schema.string.optional(),
              onScrollBgGradiant: schema.string.optional(),
              contentColor: schema.string.optional(),
              onScrollContentColor: schema.string.optional(),
              title: schema.string.optional(),
              icon: schema.string.optional(),
              description: schema.string.optional(),
              dotIndicator: schema.boolean.optional(),
              pageSnapping: schema.boolean.optional(),
              autoScroll: schema.boolean.optional(),
              bgImage: schema.string.optional(),
              viewPort: schema.number.optional(),
              padEnds: schema.boolean.optional(),
              gapRight: schema.number.optional(),
              gapLeft: schema.number.optional(),
              paddingRight: schema.number.optional(),
              paddingTop: schema.number.optional(),
              paddingBottom: schema.number.optional(),
              paddingLeft: schema.number.optional(),
              height: schema.number.optional(),
              width: schema.number.optional(),
              appBarColor: schema.string.optional(),
              appBarTextColor: schema.string.optional(),
              showIcon: schema.boolean.optional(),
              isBackgroundTransparent: schema.boolean.optional(),
            }),
          }),
          items: schema.array().members(
            schema.object().members({
              // Old format - backward compatibility
              id: schema.enum.optional(Object.values(ComponentDataIdEnum)),
              order: schema.number(),
              // New nested format
              componentIds: schema.array.optional().members(
                schema.object().members({
                  id: schema.enum(Object.values(ComponentDataIdEnum)),
                  order: schema.number(),
                }),
              ),
              // Type identifier for nested groups
              subComponentType: schema.enum.optional(Object.values(SubComponentTypeEnum)),
            }),
          ),
        }),
      ),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'categoryId.enum': 'The user category provided is invalid.',
    'screen.required': 'The screen field is required.',
    'screen.enum': 'The screen must be a valid enum.',
    'theme.required': 'The theme field is required.',
    'theme.enum': 'The theme must be either LIGHT or DARK.',
    // componentDetails,
    'componentDetails.data.required': 'Component data is required',
    'componentDetails.data.*.componentType.required': 'Each Component Data should have component type',
    'componentDetails.data.*.order.required': 'Each Component Data should have order',
    'componentDetails.data.*.items.required': 'Each Component Data should have items',
    'componentDetails.data.*.items.*.id.required': 'Each Item should have id',
    'componentDetails.data.*.items.*.order.required': 'Each Item should have order',
    'componentDetails.data.*.componentType.enum': 'Invalid component type.',
    'componentDetails.data.*.dynamicBannerType.enum': 'Invalid dynamic banner type.',
    'componentDetails.data.*.items.*.id.enum': 'Invalid component data ID.',
    'componentDetails.data.*.items.*.componentIds.*.id.required': 'Each nested component should have id',
    'componentDetails.data.*.items.*.componentIds.*.order.required': 'Each nested component should have order',
    'componentDetails.data.*.items.*.componentIds.*.id.enum': 'Invalid nested component data ID.',
    'componentDetails.data.*.items.*.subComponentType.enum': 'Invalid sub component type.',
    'componentDetails.data.*.data.action.screen.enum': 'Please enter a valid screen value',
  };
}
