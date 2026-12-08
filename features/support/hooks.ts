import { Before } from '@cucumber/cucumber';
import { LiquidWorld } from './world';

Before(function (this: LiquidWorld) {
  this.response = null;
  this.responseText = null;
  this.responseData = null;
});
