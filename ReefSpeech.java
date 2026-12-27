package fit.ritm.daily;

import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Set;

/** Read a single explicitly selected reply using an installed, non-network Russian voice. */
final class ReefSpeech {
    private final Main app;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private TextToSpeech engine;
    private AudioFocusRequest focus;
    private int generation;
    private String current;

    ReefSpeech(Main app){this.app=app;}

    void start(String token,String message){
        if(!app.unlocked||!app.valid(token)||message==null||message.trim().isEmpty()||message.length()>30000){
            app.emit("readAloudStatus",token,"error");
            return;
        }
        stop();
        final int request=++generation;
        current=token;
        try{
            engine=new TextToSpeech(app.getApplicationContext(),status->
                ui.post(()->ready(request,status,message)));
            ui.postDelayed(()->{
                if(request==generation&&focus==null)finish("unavailable");
            },12000);
        }catch(RuntimeException e){finish("unavailable");}
    }

    private boolean offline(android.speech.tts.Voice v){
        return v!=null&&v.getLocale()!=null&&"ru".equals(v.getLocale().getLanguage())&&
            !v.isNetworkConnectionRequired()&&(v.getFeatures()==null||
                !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED));
    }

    private void ready(int request,int status,String message){
        if(request!=generation)return;
        if(!app.unlocked||engine==null||status!=TextToSpeech.SUCCESS){finish("unavailable");return;}
        try{
            Set<android.speech.tts.Voice> voices=engine.getVoices();
            android.speech.tts.Voice best=null;
            if(voices!=null)for(android.speech.tts.Voice candidate:voices){
                if(offline(candidate)&&(best==null||candidate.getQuality()>best.getQuality()))best=candidate;
            }
            if(best==null||engine.setVoice(best)!=TextToSpeech.SUCCESS||!offline(engine.getVoice())){
                finish("unavailable");return;
            }
            AudioAttributes attributes=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
            AudioManager audio=app.getSystemService(AudioManager.class);
            focus=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                .setAudioAttributes(attributes).setOnAudioFocusChangeListener(change->{
                    if(change<0&&generation==request)stop();
                },ui).build();
            if(audio==null||audio.requestAudioFocus(focus)!=AudioManager.AUDIOFOCUS_REQUEST_GRANTED){
                finish("busy");return;
            }
            engine.setAudioAttributes(attributes);
            engine.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                @Override public void onStart(String id){ui.post(()->{
                    if(request==generation)app.emit("readAloudStatus",current,"playing");
                });}
                @Override public void onDone(String id){if("end".equals(id))complete("done");}
                @Override public void onError(String id){complete("error");}
                private void complete(String status){
                    ui.post(()->{if(request==generation)finish(status);});
                }
            });
            int max=TextToSpeech.getMaxSpeechInputLength()-4;
            int start=0;
            while(start<message.length()){
                int end=Math.min(message.length(),start+max);
                if(end<message.length()){
                    int space=message.lastIndexOf(' ',end);
                    if(space>start+max/2)end=space+1;
                    if(Character.isHighSurrogate(message.charAt(end-1)))end--;
                }
                String id=end==message.length()?"end":"part"+start;
                if(engine.speak(message.substring(start,end),start==0?TextToSpeech.QUEUE_FLUSH:
                        TextToSpeech.QUEUE_ADD,null,id)!=TextToSpeech.SUCCESS){finish("error");return;}
                start=end;
            }
        }catch(RuntimeException e){finish("error");}
    }

    void stop(){finish("done");}

    private void finish(String state){
        generation++;
        String token=current;
        current=null;
        if(engine!=null){
            try{engine.stop();engine.shutdown();}catch(RuntimeException ignored){}
            engine=null;
        }
        if(focus!=null){
            try{app.getSystemService(AudioManager.class).abandonAudioFocusRequest(focus);}catch(RuntimeException ignored){}
            focus=null;
        }
        if(token!=null)app.emit("readAloudStatus",token,state);
    }
}
