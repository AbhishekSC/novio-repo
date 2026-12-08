import { schema, rules } from '@ioc:Adonis/Core/Validator';
import { PlatformEnum } from 'App/Libraries/CredilioApi/contracts/enum/core';
import Utils from 'App/Utils/Utils';
import { AnalyticsToolsEnum, ComponentTypeEnum } from 'Contracts/enums/ScreenView';

export default class ComponentCreateValidator {
  constructor(public data: Record<string, unknown>) {}

  public schema = schema.create({
    type: schema.enum(Object.values(ComponentTypeEnum)),
    platform: schema.enum(Object.values(PlatformEnum)),
    isActive: schema.boolean(),
    data: schema.object.optional().members({
      title: schema.string.optional({}, [rules.trim()]),
      titleHighlightedWords: schema.array.optional().members(
        schema.object().members({
          text: schema.string.optional(),
          color: schema.string.optional(),
        }),
      ),
      icon: schema.string.optional({ trim: true }),
      progress: schema.string.optional({ trim: true }),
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
        screen: schema.string.optional(),
        mode: schema.string.optional(),
        event: schema.object.optional().members({
          eventName: schema.string.optional(),
          analyticsTools: schema.array.optional().members(schema.enum(Object.values(AnalyticsToolsEnum))),
          eventProperties: schema.object.optional().members({
            buttonName: schema.string.optional(),
            bannerName: schema.string.optional(),
            coinCount: schema.number.optional(),
            categoryName: schema.string.optional(),
            bannerOrder: schema.number.optional(),
            videoOrder: schema.number.optional(),
          }),
        }),
      }),
      properties: schema.object.optional().members({
        bgColor: schema.string.optional(),
        bgGradiant: schema.string.optional(),
        onScrollBgColor: schema.string.optional(),
        onScrollBgGradiant: schema.string.optional(),
        contentColor: schema.string.optional(),
        onScrollContentColor: schema.string.optional(),
        description: schema.string.optional(),
        title: schema.string.optional(),
        dotIndicator: schema.boolean.optional(),
        pageSnapping: schema.boolean.optional(),
        autoScroll: schema.boolean.optional(),
        bgImage: schema.string.optional(),
        viewPort: schema.number.optional(),
        padEnds: schema.boolean.optional(),
        gapRight: schema.number.optional(),
        gapLeft: schema.number.optional(),
        paddingRight: schema.number.optional(),
        paddingLeft: schema.number.optional(),
        height: schema.number.optional(),
        width: schema.number.optional(),
        appBarColor: schema.string.optional(),
        appBarTextColor: schema.string.optional(),
        icon: schema.string.optional(),
        highlightedWords: schema.array.optional().members(
          schema.object.optional().members({
            text: schema.string.optional(),
            color: schema.string.optional(),
          }),
        ),
        showIcon: schema.boolean.optional(),
        isCardClosed: schema.boolean.optional(),
        isBackgroundTransparent: schema.boolean.optional(),
      }),
    }),
  });

  public cacheKey = Utils.hash([__dirname, this.constructor.name].join('/'));

  public messages = {
    'type.required': 'Type is required',
    'type.enum': 'The type must be a valid value.',
    'platform.enum': 'The platform must be a valid value.',
    'platform.require': 'platform is required',
    'isActive.required': 'The isActive field is required.',
  };
}
