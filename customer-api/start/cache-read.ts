import CacheReplica from 'App/Libraries/CacheReplica';
import Redis from '@ioc:Adonis/Addons/Redis';
import Cache from '@ioc:Adonis/Addons/Adonis5-Cache';

Cache.registerStorage('replica', new CacheReplica(Redis));
