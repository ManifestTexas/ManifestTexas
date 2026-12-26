from film import *
f = Film('avatar', 19.0, 'trap', at=0, end=('Your avatar', 'manifesttexaslive.com/vr'))
f.say(.15, 2.9, 'Your avatar').say(2.9, 6.2, 'Pick a face.\nChange anything.').say(6.2, 10.0, 'Any style, any era').say(10.0, 13.8, 'Then step into\nthe photo booth')
f.show(0, 'a_open.jpg').show(2.0, 'a_who1.jpg', 'fade', .3).cam(2.6, 1.3, 195, 380, 1.0).tap(4.0, 204, 407).show(4.12, 'a_hair.jpg', 'fade', .2).tap(5.3, 303, 407).show(5.42, 'a_fit.jpg', 'fade', .2)
f.tap(6.3, 83, 407).show(6.45, 'a_st_techno.jpg', 'fade', .2).show(7.6, 'a_st_texas.jpg', 'fade', .2).show(8.75, 'a_st_y2k.jpg', 'fade', .2).cam(9.4, 1., 195, 395, .7)
f.show(10.0, 'a_b_snow.jpg', 'push', .45).tap(11.2, 200, 549).show(11.32, 'a_b_open.jpg', 'fade', .2).tap(12.6, 288, 756)
f.show(12.8, 'a_b_done.jpg', 'fade', .25).full(13.5, 15.2, [f'{D}/shot/a_pic_story.jpg'], 30, .3, clean=True).full(14.9, 16.6, [f'{D}/shot/a_pic_all.jpg'], 30, .3, last=True, clean=True)
f.go()
